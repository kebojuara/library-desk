package com.lms.demo.config;

import com.lms.demo.service.UserService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("account-repair")
public class AccountRepair implements ApplicationRunner {
    private final UserService users;
    private final String id;
    private final String email;
    private final String password;

    public AccountRepair(UserService users, @Value("${LMS_REPAIR_ID:}") String id,
                         @Value("${LMS_REPAIR_EMAIL:}") String email,
                         @Value("${LMS_REPAIR_PASSWORD:}") String password) {
        this.users = users;
        this.id = id;
        this.email = email;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (id.isBlank() || email.isBlank() || password.isBlank()) {
            throw new IllegalArgumentException("Set LMS_REPAIR_ID, LMS_REPAIR_EMAIL and LMS_REPAIR_PASSWORD.");
        }
        users.repair(id, email, password);
    }
}
