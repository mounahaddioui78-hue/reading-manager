package com.readingmanager.repositories;

import com.readingmanager.models.RespuestaAlumno;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RespuestaAlumnoRepository extends JpaRepository<RespuestaAlumno, Long> {
    List<RespuestaAlumno> findByEntregaId(Long entregaId);
}
