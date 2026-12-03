package com.lms.demo.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record BookUpdate(
        @NotBlank @Size(min = 3, max = 255) String title,
        @Size(max = 255) String publisher,
        @NotNull @Min(1) Integer pages
) {}
