package com.lms.demo.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record UserDto(
        @NotBlank @Email @Size(max = 255) String email,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) @NotBlank @Size(min = 12, max = 72) String password,
        @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) @NotBlank @Size(max = 72) String repeatPassword,
        @NotBlank @Size(max = 255) String name,
        @NotNull @Past LocalDate dob
) {
    public UserDto {
        if (email != null) email = email.strip();
    }

    @Override
    public String toString() {
        return "UserDto[registration]";
    }
}
