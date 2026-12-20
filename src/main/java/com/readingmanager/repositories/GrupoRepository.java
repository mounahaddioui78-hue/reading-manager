package com.readingmanager.repositories;

import com.readingmanager.models.Grupo;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GrupoRepository extends JpaRepository<Grupo, Long> {
    List<Grupo> findByCursoId(Long cursoId);
}
