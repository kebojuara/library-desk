package com.lms.demo.data.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "book")
@Data
public class Book {
  @Id
  @Column(name = "isbn")
  @NotBlank
  @Size(min = 5, max = 64)
  @JsonProperty("isbn")
  private String isbn;

  @Column(name = "title")
  @NotBlank
  @Size(min = 3, max = 255)
  @JsonProperty("title")
  private String title;

  @Column(name = "cover")
  @Size(max = 128)
  @JsonProperty("cover")
  private String cover;

  @Column(name = "publisher")
  @Size(max = 255)
  @JsonProperty("publisher")
  private String publisher;

  @Column(name = "pages")
  @NotNull
  @Min(1)
  @JsonProperty("pages")
  private Integer pages;

  @Column(name = "available")
  @Min(0)
  @JsonProperty("available")
  private int available;


}
