package com.lms.demo.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class BookingRequest {
    @NotBlank
    @Size(max = 64)
    private String isbn;

    @Min(1)
    private int quantity = 1;
}
