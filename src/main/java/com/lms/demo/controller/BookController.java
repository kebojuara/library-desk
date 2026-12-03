package com.lms.demo.controller;

import com.lms.demo.data.model.Book;
import com.lms.demo.dto.BookUpdate;
import com.lms.demo.service.BookService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class BookController {
    private final BookService service;

    public BookController(BookService service) {
        this.service = service;
    }

    @GetMapping("/getBooks")
    public List<Book> books() {
        return service.findAll();
    }

    @GetMapping("/count")
    public long count() {
        return service.count();
    }

    @PostMapping("/addBook")
    public ResponseEntity<Void> add(@RequestBody List<Book> books) {
        service.addAll(books);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/delBook")
    public ResponseEntity<Void> delete(@RequestBody List<Book> books) {
        service.deleteAll(books);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/books")
    public Book update(@RequestParam String isbn, @Valid @RequestBody BookUpdate update) {
        return service.update(isbn, update);
    }
}
