package com.lms.demo.config;

import com.lms.demo.service.UserService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!account-repair")
public class AdminBootstrap implements ApplicationRunner {
    private final UserService users;
    private final String email;
    private final String password;

    public AdminBootstrap(UserService users, @Value("${lms.admin.email}") String email,
                          @Value("${lms.admin.password}") String password) {
        this.users = users;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (email.isBlank() && password.isEmpty()) return;
        if (email.isBlank() || password.isBlank()) {
            throw new IllegalArgumentException("Set both LMS_ADMIN_EMAIL and LMS_ADMIN_PASSWORD for bootstrap.");
        }
        users.bootstrapAdmin(email, password);
    }
}
