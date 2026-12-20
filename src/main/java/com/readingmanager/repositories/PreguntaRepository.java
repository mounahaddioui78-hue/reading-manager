package com.readingmanager.repositories;

import com.readingmanager.models.Pregunta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PreguntaRepository extends JpaRepository<Pregunta, Long> {
    List<Pregunta> findByReadingIdOrderByOrdenAsc(Long readingId);
}
