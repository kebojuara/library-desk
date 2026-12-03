package com.lms.demo.service;

import com.lms.demo.data.model.Booking;
import com.lms.demo.data.model.User;
import com.lms.demo.data.repository.BookingRepository;
import com.lms.demo.data.repository.UserRepository;
import com.lms.demo.dto.Account;
import com.lms.demo.dto.BookingView;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Service
public class BookingService {
    private final BookingRepository repository;
    private final BookService books;
    private final UserRepository users;

    public BookingService(BookingRepository repository, BookService books, UserRepository users) {
        this.repository = repository;
        this.books = books;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<BookingView> findAll(Account account) {
        if (!account.administrator()) {
            return repository.findByOwnerIdOrderByBookingDateDescCreatedAtDescBookingIdDesc(account.id()).stream()
                    .map(booking -> BookingView.from(booking, account.name())).toList();
        }
        var bookings = repository.findAllByOrderByBookingDateDescCreatedAtDescBookingIdDesc();
        var ids = bookings.stream().map(Booking::getOwnerId).filter(Objects::nonNull).distinct().toList();
        var names = new HashMap<String, String>();
        for (User user : users.findAllById(ids)) names.put(user.getId(), user.getName());
        return bookings.stream().map(booking -> BookingView.from(booking, names.get(booking.getOwnerId()))).toList();
    }

    @Transactional
    public BookingView create(String isbn, int quantity, String requestKey, Account account) {
        String key = validateKey(requestKey);
        var book = books.requireLocked(isbn.strip());
        if (key != null) {
            var previous = repository.findByOwnerIdAndRequestKey(account.id(), key);
            if (previous.isPresent()) {
                Booking booking = previous.get();
                if (!book.getIsbn().equals(booking.getIsbn()) || booking.getQuantity() != quantity) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "This reservation request was already used.");
                }
                return BookingView.from(booking, account.name());
            }
        }
        if (book.getAvailable() < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "There are not enough copies available.");
        }
        book.setAvailable(book.getAvailable() - quantity);
        Booking booking = new Booking();
        booking.setOwnerId(account.id());
        booking.setIsbn(book.getIsbn());
        booking.setQuantity(quantity);
        var createdAt = Instant.now();
        booking.setBookingDate(createdAt.atOffset(ZoneOffset.UTC).toLocalDate());
        booking.setCreatedAt(createdAt);
        booking.setStatus(Booking.Status.ACTIVE);
        booking.setRequestKey(key);
        return BookingView.from(repository.saveAndFlush(booking), account.name());
    }

    @Transactional
    public void cancel(String id, Account account) {
        Booking booking = repository.lockById(id).orElseThrow(this::bookingNotFound);
        if (!account.administrator() && !account.id().equals(booking.getOwnerId())) throw bookingNotFound();
        switch (booking.getStatus()) {
            case ACTIVE -> {
                var book = books.requireLocked(booking.getIsbn());
                book.setAvailable(Math.addExact(book.getAvailable(), booking.getQuantity()));
                booking.setStatus(Booking.Status.CANCELLED);
                booking.setClosedAt(Instant.now());
            }
            // Legacy reservations never deducted stock. Closing them preserves history without increasing availability.
            case LEGACY -> {
                booking.setStatus(Booking.Status.LEGACY_CLOSED);
                booking.setClosedAt(Instant.now());
            }
            case CANCELLED, LEGACY_CLOSED -> { }
        }
    }

    private String validateKey(String value) {
        if (value == null) return null;
        try {
            String normalized = UUID.fromString(value).toString();
            if (normalized.equalsIgnoreCase(value)) return normalized;
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("The idempotency key must be a UUID.");
        }
        throw new IllegalArgumentException("The idempotency key must be a UUID.");
    }

    private ResponseStatusException bookingNotFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Reservation not found.");
    }
}
