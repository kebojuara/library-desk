package com.lms.demo.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
public class CancelBookingRequest {

    @NotBlank
    @Size(max = 64)
    @JsonProperty("bookingId")
    private String bookingId;
}
