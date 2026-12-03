package com.lms.demo.controller;

import com.lms.demo.data.model.Booking;
import com.lms.demo.data.model.User;
import com.lms.demo.data.repository.BookRepository;
import com.lms.demo.data.repository.BookingRepository;
import com.lms.demo.data.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BookControllerIntegrationTest {
    private static final String ISBN = "9780134685991";
    private static final String VALID = "[{\"isbn\":\"" + ISBN + "\",\"title\":\"Effective Java\",\"pages\":416,\"available\":3}]";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired BookRepository books;
    @Autowired BookingRepository bookings;
    @Autowired UserRepository users;

    private MockHttpSession admin;
    private MockHttpSession member;
    private MockHttpSession other;

    @BeforeEach
    void setup() {
        bookings.deleteAll();
        books.deleteAll();
        users.deleteAll();
        admin = signedIn("admin@example.test", User.Role.ADMIN);
        member = signedIn("member@example.test", User.Role.MEMBER);
        other = signedIn("other@example.test", User.Role.MEMBER);
    }

    @Test
    void addBooks_rejectsInvalidPayload() throws Exception {
        postJson(admin, "/api/addBook", "[{\"isbn\":\"123\",\"title\":\"Go\",\"pages\":0,\"available\":-1}]")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").exists());
        assertThat(books.count()).isZero();
    }

    @Test
    void addBooks_acceptsValidPayloadAndPersists() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        assertThat(books.count()).isEqualTo(1);
        mvc.perform(get("/api/getBooks").session(member)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].isbn").value(ISBN));
    }

    @Test
    void getBooks_returnsEmptyList() throws Exception {
        mvc.perform(get("/api/getBooks").session(member)).andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void count_returnsZeroForEmptyCatalogue() throws Exception {
        mvc.perform(get("/api/count").session(member)).andExpect(status().isOk())
                .andExpect(content().string("0"));
    }

    @Test
    void getBookings_returnsEmptyList() throws Exception {
        mvc.perform(get("/api/getBookingDetails").session(member)).andExpect(status().isOk())
                .andExpect(content().json("[]"));
    }

    @Test
    void addBooks_rejectsEmptyBatch() throws Exception {
        postJson(admin, "/api/addBook", "[]").andExpect(status().isBadRequest());
    }

    @Test
    void addBooks_rejectsShortIsbn() throws Exception {
        postJson(admin, "/api/addBook", VALID.replace(ISBN, "1234")).andExpect(status().isBadRequest());
    }

    @Test
    void addBooks_rejectsShortTitle() throws Exception {
        postJson(admin, "/api/addBook", VALID.replace("Effective Java", "ab")).andExpect(status().isBadRequest());
    }

    @Test
    void addBooks_rejectsZeroPages() throws Exception {
        postJson(admin, "/api/addBook", VALID.replace("416", "0")).andExpect(status().isBadRequest());
    }

    @Test
    void addBooks_rejectsNegativeAvailable() throws Exception {
        postJson(admin, "/api/addBook", VALID.replace(":3}", ":-1}")).andExpect(status().isBadRequest());
    }

    @Test
    void deleteBooks_rejectsEmptySelection() throws Exception {
        postJson(admin, "/api/delBook", "[]").andExpect(status().isBadRequest());
    }

    @Test
    void deleteBooks_deletesExistingBook() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        postJson(admin, "/api/delBook", VALID).andExpect(status().isNoContent());
        assertThat(books.count()).isZero();
    }

    @Test
    void makeBooking_persistsBookingAndDeductsCopies() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        reserve(member, 2);
        assertThat(bookings.count()).isEqualTo(1);
        assertThat(books.findById(ISBN).orElseThrow().getAvailable()).isEqualTo(1);
    }

    @Test
    void makeBooking_rejectsZeroQuantity() throws Exception {
        postJson(member, "/api/makeBooking", "{\"isbn\":\"" + ISBN + "\",\"quantity\":0}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void makeBooking_rejectsMissingIsbn() throws Exception {
        postJson(member, "/api/makeBooking", "{\"quantity\":1}").andExpect(status().isBadRequest());
    }

    @Test
    void cancelBooking_recordsHistoryAndRestoresOnce() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        String id = reserve(member, 1);
        String body = "{\"bookingId\":\"" + id + "\"}";
        postJson(member, "/api/cancelBooking", body).andExpect(status().isNoContent());
        postJson(member, "/api/cancelBooking", body).andExpect(status().isNoContent());
        assertThat(bookings.findById(id).orElseThrow().getStatus()).isEqualTo(Booking.Status.CANCELLED);
        assertThat(books.findById(ISBN).orElseThrow().getAvailable()).isEqualTo(3);
    }

    @Test
    void cancelBooking_returnsNotFoundForUnknownBooking() throws Exception {
        postJson(member, "/api/cancelBooking", "{\"bookingId\":\"missing\"}")
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.message").exists());
    }

    @Test
    void cancelBooking_rejectsMissingBookingId() throws Exception {
        postJson(member, "/api/cancelBooking", "{}").andExpect(status().isBadRequest());
    }

    @Test
    void register_rejectsPasswordMismatch() throws Exception {
        postJson(new MockHttpSession(), "/user/register", """
                {"email":"register@example.test","password":"first-example-value","repeatPassword":"second-example-value","name":"Test member","dob":"2000-01-01"}
                """).andExpect(status().isBadRequest()).andExpect(jsonPath("$.message").value("Passwords do not match."));
    }

    @Test
    void rejectsMissingAndInsufficientStock() throws Exception {
        String body = "{\"isbn\":\"" + ISBN + "\",\"quantity\":4}";
        postJson(member, "/api/makeBooking", body).andExpect(status().isNotFound());
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        postJson(member, "/api/makeBooking", body).andExpect(status().isConflict());
        assertThat(bookings.count()).isZero();
    }

    @Test
    void rejectsUnauthorizedMutationsAndHidesOtherMemberRecords() throws Exception {
        mvc.perform(get("/api/getBooks")).andExpect(status().isUnauthorized());
        postJson(member, "/api/addBook", VALID).andExpect(status().isForbidden());
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        String id = reserve(member, 1);
        mvc.perform(get("/api/getBookingDetails").session(other)).andExpect(content().json("[]"));
        postJson(other, "/api/cancelBooking", "{\"bookingId\":\"" + id + "\"}").andExpect(status().isNotFound());
        mvc.perform(get("/api/getBookingDetails").session(admin)).andExpect(jsonPath("$[0].bookingId").value(id));
    }

    @Test
    void keepsHistoryAndRejectsDuplicateAdds() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        postJson(admin, "/api/addBook", VALID.replace("Effective Java", "Changed"))
                .andExpect(status().isConflict());
        assertThat(books.findById(ISBN).orElseThrow().getTitle()).isEqualTo("Effective Java");
        reserve(member, 1);
        postJson(admin, "/api/delBook", VALID).andExpect(status().isConflict());
    }

    @Test
    void metadataEditPreservesInventory() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        var edit = request(HttpMethod.PUT, "/api/books?isbn=" + ISBN).session(admin)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"title\":\"Updated title\",\"publisher\":\"Test press\",\"pages\":400,\"available\":99}");
        mvc.perform(withCsrf(admin, edit)).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(3));
    }

    @Test
    void repeatedReservationKeyDeductsOnce() throws Exception {
        postJson(admin, "/api/addBook", VALID).andExpect(status().isOk());
        String key = UUID.randomUUID().toString();
        String body = "{\"isbn\":\"" + ISBN + "\",\"quantity\":2}";
        for (int i = 0; i < 2; i++) {
            var request = post("/api/makeBooking").session(member).contentType(MediaType.APPLICATION_JSON)
                    .header("Idempotency-Key", key).content(body);
            mvc.perform(withCsrf(member, request)).andExpect(status().isOk());
        }
        assertThat(books.findById(ISBN).orElseThrow().getAvailable()).isEqualTo(1);
        assertThat(bookings.count()).isEqualTo(1);
    }

    private String reserve(MockHttpSession session, int quantity) throws Exception {
        var response = postJson(session, "/api/makeBooking", "{\"isbn\":\"" + ISBN + "\",\"quantity\":" + quantity + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.bookingId").isNotEmpty()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).get("bookingId").asString();
    }

    private ResultActions postJson(MockHttpSession session, String path, String body) throws Exception {
        return mvc.perform(withCsrf(session, post(path).session(session)
                .contentType(MediaType.APPLICATION_JSON).content(body)));
    }

    private MockHttpServletRequestBuilder withCsrf(MockHttpSession session, MockHttpServletRequestBuilder request)
            throws Exception {
        var response = mvc.perform(get("/auth/csrf").session(session)).andExpect(status().isOk()).andReturn().getResponse();
        var csrf = json.readTree(response.getContentAsString());
        return request.header(csrf.get("headerName").asString(), csrf.get("token").asString());
    }

    private MockHttpSession signedIn(String email, User.Role role) {
        var user = new User();
        user.setEmail(email);
        user.setName(role.name());
        user.setRole(role);
        users.saveAndFlush(user);
        var session = new MockHttpSession();
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(email, null,
                AuthorityUtils.createAuthorityList("ROLE_" + role.name())));
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
        return session;
    }
}
