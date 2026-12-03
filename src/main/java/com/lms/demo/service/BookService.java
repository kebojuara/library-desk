package com.lms.demo.service;

import com.lms.demo.data.model.Book;
import com.lms.demo.data.repository.BookRepository;
import com.lms.demo.data.repository.BookingRepository;
import com.lms.demo.dto.BookUpdate;
import jakarta.persistence.EntityManager;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Validator;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class BookService {
    private final BookRepository repository;
    private final BookingRepository bookings;
    private final EntityManager entities;
    private final Validator validator;

    public BookService(BookRepository repository, BookingRepository bookings, EntityManager entities, Validator validator) {
        this.repository = repository;
        this.bookings = bookings;
        this.entities = entities;
        this.validator = validator;
    }

    public List<Book> findAll() {
        return repository.findAll(Sort.by("title", "isbn"));
    }

    public long count() {
        return repository.count();
    }

    @Transactional
    public void addAll(List<Book> books) {
        validateBatch(books);
        Set<String> seen = new HashSet<>();
        for (Book book : books) {
            book.setIsbn(isbn(book));
            if (book.getTitle() != null) book.setTitle(book.getTitle().strip());
            var violations = validator.validate(book);
            if (!violations.isEmpty()) throw new ConstraintViolationException(violations);
            if (!seen.add(book.getIsbn().toUpperCase(Locale.ROOT)) || repository.existsById(book.getIsbn())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "That ISBN is already in the catalog.");
            }
            // An insert preserves the existing record if a concurrent request adds the same ISBN.
            entities.persist(book);
        }
        repository.flush();
    }

    @Transactional
    public void deleteAll(List<Book> books) {
        validateBatch(books);
        for (String isbn : books.stream().map(this::isbn).distinct().sorted().toList()) {
            Book book = requireLocked(isbn);
            if (bookings.existsByIsbn(book.getIsbn())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This title has reservation history.");
            }
            repository.delete(book);
        }
        repository.flush();
    }

    @Transactional
    public Book update(String isbn, BookUpdate update) {
        Book book = requireLocked(isbn);
        String title = update.title().strip();
        if (title.length() < 3) throw new IllegalArgumentException("Enter a title with at least three characters.");
        book.setTitle(title);
        book.setPages(update.pages());
        book.setPublisher(update.publisher() == null ? null : update.publisher().strip());
        return book;
    }

    Book requireLocked(String isbn) {
        return repository.lockByIsbn(isbn)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Book not found."));
    }

    private void validateBatch(List<Book> books) {
        if (books.isEmpty() || books.size() > 100) {
            throw new IllegalArgumentException("Select between 1 and 100 titles.");
        }
    }

    private String isbn(Book book) {
        if (book == null || book.getIsbn() == null || book.getIsbn().isBlank() || book.getIsbn().length() > 64) {
            throw new IllegalArgumentException("Enter a valid ISBN for each title.");
        }
        return book.getIsbn().strip();
    }
}
