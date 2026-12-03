package com.lms.demo.data.repository;

import com.lms.demo.data.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, String> {
    Optional<User> findByEmail(String email);
    boolean existsByLegacyLoginEmailAndEmailIsNull(String email);
}
