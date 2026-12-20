package com.readingmanager.controllers;

import com.readingmanager.models.Profesor;
import com.readingmanager.models.Reading;
import com.readingmanager.repositories.ProfesorRepository;
import com.readingmanager.repositories.ReadingRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/readings")
public class ReadingController {

    private final ReadingRepository readingRepository;
    private final ProfesorRepository profesorRepository;

    public ReadingController(
            ReadingRepository readingRepository,
            ProfesorRepository profesorRepository) {
        this.readingRepository = readingRepository;
        this.profesorRepository = profesorRepository;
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

    public record CrearReadingRequest(
            Long profesorId,
            String titulo,
            String textoIngles,
            String tokenQr,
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
