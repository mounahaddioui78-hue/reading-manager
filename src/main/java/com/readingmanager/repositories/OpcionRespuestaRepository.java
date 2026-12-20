package com.readingmanager.repositories;

import com.readingmanager.models.OpcionRespuesta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OpcionRespuestaRepository extends JpaRepository<OpcionRespuesta, Long> {
    List<OpcionRespuesta> findByPreguntaId(Long preguntaId);
}
