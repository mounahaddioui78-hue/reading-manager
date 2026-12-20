package com.readingmanager.repositories;

import com.readingmanager.models.Reading;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ReadingRepository extends JpaRepository<Reading, Long> {
    Optional<Reading> findByTokenQr(String tokenQr);
    List<Reading> findByProfesorId(Long profesorId);
}
