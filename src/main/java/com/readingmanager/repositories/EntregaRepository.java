package com.readingmanager.repositories;

import com.readingmanager.models.Entrega;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EntregaRepository extends JpaRepository<Entrega, Long> {
    Optional<Entrega> findByCodigoConsultaHash(String codigoConsultaHash);
    List<Entrega> findByReadingId(Long readingId);
}
