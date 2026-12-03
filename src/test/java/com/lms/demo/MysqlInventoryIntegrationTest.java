package com.lms.demo;

import com.lms.demo.data.model.Book;
import com.lms.demo.data.model.Booking;
import com.lms.demo.data.model.User;
import com.lms.demo.data.repository.BookRepository;
import com.lms.demo.data.repository.BookingRepository;
import com.lms.demo.data.repository.UserRepository;
import com.lms.demo.dto.Account;
import com.lms.demo.service.BookService;
import com.lms.demo.service.BookingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = {
        "spring.datasource.url=${LMS_IT_DB_URL}",
        "spring.datasource.username=${LMS_IT_DB_USER}",
        "spring.datasource.password=${LMS_IT_DB_PASSWORD}"
})
@EnabledIfEnvironmentVariable(named = "LMS_IT_DB_URL", matches = "jdbc:mysql://[^/]+/lms_verified(?:\\?.*)?")
class MysqlInventoryIntegrationTest {
    @Autowired JdbcTemplate jdbc;
    @Autowired BookRepository books;
    @Autowired BookingRepository reservations;
    @Autowired UserRepository users;
    @Autowired BookingService bookingService;
    @Autowired BookService bookService;

    @BeforeEach
    void verifyDatabase() {
        assertThat(jdbc.queryForObject("SELECT DATABASE()", String.class)).isEqualTo("lms_verified");
        assertThat(jdbc.queryForObject("SELECT VERSION()", String.class)).startsWith("8.4.");
    }

    @Test
    void exactlyOneMemberGetsTheLastCopy() throws Exception {
        Book book = book(1);
        Account first = member();
        Account second = member();
        var statuses = race(() -> reserve(book, first), () -> reserve(book, second));
        assertThat(statuses).containsExactlyInAnyOrder(HttpStatus.OK, HttpStatus.CONFLICT);
        assertThat(stock(book)).isZero();
    }

    @Test
    void twoConcurrentCancellationsRestoreCopiesOnce() throws Exception {
        Book book = book(3);
        Account owner = member();
        String id = bookingService.create(book.getIsbn(), 2, null, owner).bookingId();
        Callable<String> cancel = () -> { bookingService.cancel(id, owner); return id; };
        assertThat(race(cancel, cancel)).containsExactly(id, id);
        assertThat(stock(book)).isEqualTo(3);
        assertThat(reservations.findById(id).orElseThrow().getStatus()).isEqualTo(Booking.Status.CANCELLED);
    }

    @Test
    void foreignKeyFailureDoesNotConsumeStock() {
        Book book = book(2);
        Account missing = new Account("missing", "Fixture", "missing@example.test", User.Role.MEMBER);
        assertThatThrownBy(() -> bookingService.create(book.getIsbn(), 1, null, missing))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThat(stock(book)).isEqualTo(2);
        assertThat(reservations.existsByIsbn(book.getIsbn())).isFalse();
    }

    @Test
    void duplicateInBatchRollsBackEarlierInsert() {
        Book saved = book(1);
        Book candidate = newBook(3);
        Book duplicate = newBook(2);
        duplicate.setIsbn(saved.getIsbn());
        assertThatThrownBy(() -> bookService.addAll(List.of(candidate, duplicate)))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(books.existsById(candidate.getIsbn())).isFalse();
        assertThat(stock(saved)).isEqualTo(1);
    }

    private HttpStatus reserve(Book book, Account member) {
        try {
            bookingService.create(book.getIsbn(), 1, UUID.randomUUID().toString(), member);
            return HttpStatus.OK;
        } catch (ResponseStatusException error) {
            return HttpStatus.valueOf(error.getStatusCode().value());
        }
    }

    private int stock(Book book) {
        return books.findById(book.getIsbn()).orElseThrow().getAvailable();
    }

    private Account member() {
        User user = new User();
        user.setName("Integration test member");
        user.setEmail(UUID.randomUUID() + "@example.test");
        return Account.from(users.saveAndFlush(user));
    }

    private Book book(int copies) {
        return books.saveAndFlush(newBook(copies));
    }

    private Book newBook(int copies) {
        Book book = new Book();
        book.setIsbn(UUID.randomUUID().toString());
        book.setTitle("Integration test title");
        book.setPages(20);
        book.setAvailable(copies);
        return book;
    }

    private <T> List<T> race(Callable<T> first, Callable<T> second) throws Exception {
        var ready = new CountDownLatch(2);
        var begin = new CountDownLatch(1);
        try (var workers = Executors.newFixedThreadPool(2)) {
            var one = workers.submit(synchronizedStart(first, ready, begin));
            var two = workers.submit(synchronizedStart(second, ready, begin));
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            begin.countDown();
            return List.of(one.get(15, TimeUnit.SECONDS), two.get(15, TimeUnit.SECONDS));
        }
    }

    private <T> Callable<T> synchronizedStart(Callable<T> work, CountDownLatch ready, CountDownLatch begin) {
        return () -> {
            ready.countDown();
            if (!begin.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("The concurrent test did not start.");
            return work.call();
        };
    }
}
