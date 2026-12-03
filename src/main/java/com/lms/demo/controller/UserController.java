package com.lms.demo.controller;

import com.lms.demo.dto.Account;
import com.lms.demo.dto.UserDto;
import com.lms.demo.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.Map;

@RestController
public class UserController {
    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    @PostMapping("/user/register")
    public Map<String, String> register(@Valid @RequestBody UserDto dto) {
        return Map.of("id", service.register(dto).id());
    }

    @GetMapping("/auth/session")
    public ResponseEntity<Account> session(Principal principal) {
        return principal == null ? ResponseEntity.noContent().build()
                : ResponseEntity.ok(service.current(principal.getName()));
    }

    @GetMapping("/auth/me")
    public Account current(Principal principal) {
        return service.current(principal.getName());
    }

    @GetMapping("/auth/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("headerName", token.getHeaderName(), "token", token.getToken());
    }
}
