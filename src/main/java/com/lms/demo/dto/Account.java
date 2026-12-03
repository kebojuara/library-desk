package com.lms.demo.dto;

import com.lms.demo.data.model.User;

public record Account(String id, String name, String email, User.Role role) {
    public static Account from(User user) {
        return new Account(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }

    public boolean administrator() {
        return role == User.Role.ADMIN;
    }
}
