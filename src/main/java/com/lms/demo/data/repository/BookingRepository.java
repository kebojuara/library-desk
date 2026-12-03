package com.lms.demo.data.repository;

import com.lms.demo.data.model.Booking;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, String> {
    List<Booking> findAllByOrderByBookingDateDescCreatedAtDescBookingIdDesc();
    List<Booking> findByOwnerIdOrderByBookingDateDescCreatedAtDescBookingIdDesc(String ownerId);
    Optional<Booking> findByOwnerIdAndRequestKey(String ownerId, String requestKey);
    boolean existsByIsbn(String isbn);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from Booking b where b.bookingId = :id")
    Optional<Booking> lockById(String id);
}
