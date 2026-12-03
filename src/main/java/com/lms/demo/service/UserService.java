package com.lms.demo.service;

import com.lms.demo.data.model.User;
import com.lms.demo.data.repository.UserRepository;
import com.lms.demo.dto.Account;
import com.lms.demo.dto.UserDto;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Service
public class UserService {
    private final UserRepository repository;
    private final PasswordEncoder encoder;

    public UserService(UserRepository repository, PasswordEncoder encoder) {
        this.repository = repository;
        this.encoder = encoder;
    }

    @Transactional
    public Account register(UserDto dto) {
        if (!dto.password().equals(dto.repeatPassword())) {
            throw new IllegalArgumentException("Passwords do not match.");
        }
        return Account.from(create(normalizeEmail(dto.email()), dto.name().strip(),
                dto.dob().toString(), dto.password(), User.Role.MEMBER));
    }

    @Transactional(readOnly = true)
    public Account current(String email) {
        return repository.findByEmail(email).map(Account::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in."));
    }

    @Transactional
    public void bootstrapAdmin(String email, String password) {
        String normalized = normalizeEmail(email);
        validateEmail(normalized);
        repository.findByEmail(normalized).ifPresentOrElse(existing -> {
            if (existing.getRole() != User.Role.ADMIN || existing.getPassword() == null) {
                throw new IllegalStateException("The bootstrap email is already attached to an existing account.");
            }
        }, () -> create(normalized, "Library administrator", null, password, User.Role.ADMIN));
    }

    @Transactional
    public void repair(String id, String email, String password) {
        String normalized = normalizeEmail(email);
        validateEmail(normalized);
        validatePassword(password);
        User user = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("The account ID does not exist."));
        boolean claimed = repository.findByEmail(normalized).filter(existing -> !existing.getId().equals(id)).isPresent();
        if (claimed) throw accountConflict();
        user.setEmail(normalized);
        user.setLegacyLoginEmail(null);
        user.setPassword(encoder.encode(password));
        repository.saveAndFlush(user);
    }

    public static String normalizeEmail(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    private User create(String email, String name, String dob, String password, User.Role role) {
        validatePassword(password);
        if (repository.findByEmail(email).isPresent() || repository.existsByLegacyLoginEmailAndEmailIsNull(email)) {
            throw accountConflict();
        }
        User user = new User();
        user.setEmail(email);
        user.setName(name);
        user.setDob(dob);
        user.setPassword(encoder.encode(password));
        user.setRole(role);
        try {
            return repository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw accountConflict();
        }
    }

    private void validateEmail(String email) {
        if (!email.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+") || email.length() > 255) {
            throw new IllegalArgumentException("Set a valid email address.");
        }
    }

    private void validatePassword(String password) {
        if (password.isBlank() || password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("Use at least 12 characters and no more than 72 bytes for the password.");
        }
    }

    private ResponseStatusException accountConflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "Unable to register this account.");
    }
}
