package com.readingmanager.controllers;

import com.readingmanager.models.Entrega;
import com.readingmanager.models.Pregunta;
import com.readingmanager.models.Profesor;
import com.readingmanager.models.Reading;
import com.readingmanager.repositories.EntregaRepository;
import com.readingmanager.repositories.PreguntaRepository;
import com.readingmanager.repositories.ProfesorRepository;
import com.readingmanager.repositories.ReadingRepository;
import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/readings")
public class ReadingController {

    private final ReadingRepository readingRepository;
    private final ProfesorRepository profesorRepository;
    private final EntregaRepository entregaRepository;
    private final PreguntaRepository preguntaRepository;
    private final EntityManager entityManager;

    public ReadingController(
            ReadingRepository readingRepository,
            ProfesorRepository profesorRepository,
            EntregaRepository entregaRepository,
            PreguntaRepository preguntaRepository,
            EntityManager entityManager) {
        this.readingRepository = readingRepository;
        this.profesorRepository = profesorRepository;
        this.entregaRepository = entregaRepository;
        this.preguntaRepository = preguntaRepository;
        this.entityManager = entityManager;
    }

    @GetMapping("/qr/{tokenQr}")
    public ResponseEntity<ReadingResponse> obtenerPorQr(@PathVariable String tokenQr) {
        return readingRepository.findByTokenQr(tokenQr)
                .map(ReadingResponse::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping
    public List<ReadingResponse> listar() {
        return readingRepository.findAll().stream()
                .map(ReadingResponse::fromEntity)
                .toList();
    }

    @GetMapping("/{id}")
    public ResponseEntity<ReadingResponse> obtener(@PathVariable Long id) {
        return readingRepository.findById(id)
                .map(ReadingResponse::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<ReadingResponse> crear(@RequestBody CrearReadingRequest req) {
        Profesor profesor = profesorRepository.findById(req.profesorId()).orElse(null);
        if (profesor == null) {
            return ResponseEntity.badRequest().build();
        }

        Reading reading = new Reading();
        reading.setProfesor(profesor);
        reading.setTitulo(req.titulo());
        reading.setTextoIngles(req.textoIngles());
        reading.setTokenQr(
                (req.tokenQr() != null && !req.tokenQr().isBlank())
                        ? req.tokenQr()
                        : UUID.randomUUID().toString()
        );
        if (req.estado() != null && !req.estado().isBlank()) {
            reading.setEstado(req.estado());
        }

        Reading saved = readingRepository.save(reading);
        return ResponseEntity.ok(ReadingResponse.fromEntity(saved));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ReadingResponse> actualizar(
            @PathVariable Long id,
            @RequestBody ActualizarReadingRequest req) {
        return readingRepository.findById(id)
                .map(reading -> {
                    if (req.titulo() != null && !req.titulo().isBlank()) {
                        reading.setTitulo(req.titulo().trim());
                    }
                    if (req.textoIngles() != null && !req.textoIngles().isBlank()) {
                        reading.setTextoIngles(req.textoIngles().trim());
                    }
                    if (req.estado() != null && !req.estado().isBlank()) {
                        reading.setEstado(req.estado());
                    }
                    Reading updated = readingRepository.save(reading);
                    return ResponseEntity.ok(ReadingResponse.fromEntity(updated));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> eliminar(
            @PathVariable Long id,
            @RequestParam(defaultValue = "false") boolean force) {
        if (!readingRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        try {
            if (force) {
                List<Entrega> entregas = entregaRepository.findByReadingId(id);
                if (!entregas.isEmpty()) {
                    List<Long> entregaIds = entregas.stream().map(Entrega::getId).toList();
                    entityManager.createNativeQuery(
                            "DELETE FROM respuesta_entrega WHERE entrega_id IN (:ids)")
                            .setParameter("ids", entregaIds)
                            .executeUpdate();
                    entregaRepository.deleteAll(entregas);
                }

                List<Pregunta> preguntas = preguntaRepository.findByReadingIdOrderByOrdenAsc(id);
                if (!preguntas.isEmpty()) {
                    List<Long> preguntaIds = preguntas.stream().map(Pregunta::getId).toList();
                    entityManager.createNativeQuery(
                            "DELETE FROM opcion_respuesta WHERE pregunta_id IN (:ids)")
                            .setParameter("ids", preguntaIds)
                            .executeUpdate();
                    preguntaRepository.deleteAll(preguntas);
                }
            }
            readingRepository.deleteById(id);
            return ResponseEntity.noContent().build();
        } catch (DataIntegrityViolationException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Cannot delete this reading because it still has questions or student submissions.");
        }
    }

    public record CrearReadingRequest(
            Long profesorId,
            String titulo,
            String textoIngles,
            String tokenQr,
            String estado
    ) {}

    public record ActualizarReadingRequest(
            String titulo,
            String textoIngles,
            String estado
    ) {}

    public record ReadingResponse(
            Long id,
            Long profesorId,
            String titulo,
            String textoIngles,
            String tokenQr,
            String estado
    ) {
        public static ReadingResponse fromEntity(Reading r) {
            Long profId = (r.getProfesor() != null) ? r.getProfesor().getId() : null;
            return new ReadingResponse(
                    r.getId(),
                    profId,
                    r.getTitulo(),
                    r.getTextoIngles(),
                    r.getTokenQr(),
                    r.getEstado()
            );
        }
    }
}
