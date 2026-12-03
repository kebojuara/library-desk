package com.lms.demo.config;

import com.lms.demo.data.repository.UserRepository;
import com.lms.demo.service.UserService;
import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    UserDetailsService userDetailsService(UserRepository users) {
        return email -> users.findByEmail(UserService.normalizeEmail(email))
                .filter(user -> user.getPassword() != null)
                .map(user -> User.withUsername(user.getEmail())
                        .password(user.getPassword()).roles(user.getRole().name()).build())
                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials."));
    }

    @Bean
    @ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
    SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http.authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(HttpMethod.GET, "/", "/index.html", "/favicon.svg", "/assets/**", "/login", "/register",
                                "/catalog", "/reservations", "/Login", "/Register", "/search", "/views/search.html",
                                "/views/register.html", "/auth/csrf", "/auth/session", "/health").permitAll()
                        .requestMatchers(HttpMethod.POST, "/user/register", "/auth/login").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/addBook", "/api/delBook").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/books").hasRole("ADMIN")
                        .requestMatchers("/api/**", "/auth/**").authenticated()
                        .anyRequest().denyAll())
                .requestCache(cache -> cache.disable())
                .headers(headers -> headers.contentSecurityPolicy(policy -> policy.policyDirectives(
                        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'")))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((req, res, ex) -> jsonError(res, 401, "Please sign in."))
                        .accessDeniedHandler((req, res, ex) -> jsonError(res, 403, "This request was denied.")))
                .formLogin(login -> login.loginPage("/login").loginProcessingUrl("/auth/login").usernameParameter("email")
                        .successHandler((req, res, auth) -> res.setStatus(204))
                        .failureHandler((req, res, ex) -> jsonError(res, 401, "Invalid email or password.")))
                .logout(logout -> logout.logoutUrl("/auth/logout").deleteCookies("JSESSIONID")
                        .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
                .addFilterBefore(new LoginAttemptsFilter(), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    static void jsonError(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
