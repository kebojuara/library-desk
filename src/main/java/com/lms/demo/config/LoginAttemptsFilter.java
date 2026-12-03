package com.lms.demo.config;

import com.lms.demo.service.UserService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpMethod;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

final class LoginAttemptsFilter extends OncePerRequestFilter {
    private static final int MAX_KEYS = 4096;
    private static final long WINDOW = TimeUnit.MINUTES.toNanos(1);
    private final Map<String, AttemptWindow> attempts = new HashMap<>();
    private final PathPatternRequestMatcher login =
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/auth/login");
    private final PathPatternRequestMatcher registration =
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/user/register");
    private long sweepAt = System.nanoTime();

    private record AttemptWindow(int count, long endsAt) {
        AttemptWindow increment() {
            return new AttemptWindow(count + 1, endsAt);
        }
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !login.matches(request) && !registration.matches(request);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        boolean signingIn = login.matches(request);
        String email = signingIn ? request.getParameter("email") : null;
        String password = signingIn ? request.getParameter("password") : null;
        if (signingIn && (email == null || email.isBlank() || email.length() > 255 || password == null
                || password.isBlank() || password.getBytes(StandardCharsets.UTF_8).length > 72)) {
            SecurityConfig.jsonError(response, 401, "Invalid email or password.");
            return;
        }
        String sourceKey = (signingIn ? "sign-in:" : "register:") + request.getRemoteAddr();
        String accountKey = signingIn ? "email:" + UserService.normalizeEmail(email) : null;
        if (!allow(sourceKey, accountKey)) {
            response.setHeader("Retry-After", "60");
            SecurityConfig.jsonError(response, 429, "Too many attempts. Wait one minute and try again.");
            return;
        }
        chain.doFilter(request, response);
    }

    private synchronized boolean allow(String sourceKey, String accountKey) {
        long now = System.nanoTime();
        if (now - sweepAt >= 0 || attempts.size() >= MAX_KEYS) {
            attempts.values().removeIf(attempt -> now - attempt.endsAt() >= 0);
            sweepAt = now + WINDOW;
        }
        AttemptWindow source = windowFor(sourceKey, now);
        AttemptWindow account = windowFor(accountKey, now);
        if (attempts.size() >= MAX_KEYS || source.count() >= (accountKey == null ? 20 : 40) || account.count() >= 8) {
            return false;
        }
        attempts.put(sourceKey, source.increment());
        if (accountKey != null) attempts.put(accountKey, account.increment());
        return true;
    }

    private AttemptWindow windowFor(String key, long now) {
        AttemptWindow current = attempts.get(key);
        return current == null || now - current.endsAt() >= 0 ? new AttemptWindow(0, now + WINDOW) : current;
    }
}
