package com.readingmanager.controllers;

import com.readingmanager.models.RespuestaAlumno;
import com.readingmanager.repositories.RespuestaAlumnoRepository;
import java.math.BigDecimal;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/respuestas")
public class RevisionController {

    private final RespuestaAlumnoRepository respuestaAlumnoRepository;

    public RevisionController(RespuestaAlumnoRepository respuestaAlumnoRepository) {
        this.respuestaAlumnoRepository = respuestaAlumnoRepository;
    }

    @PatchMapping("/{respuestaId}/revision")
    public ResponseEntity<RespuestaAlumno> revisar(
            @PathVariable Long respuestaId,
            @RequestBody RevisarRespuestaRequest req) {

        RespuestaAlumno resp = respuestaAlumnoRepository.findById(respuestaId).orElse(null);
        if (resp == null) {
            return ResponseEntity.notFound().build();
        }

        if (req.puntuacionObtenida() != null) {
            resp.setPuntuacionObtenida(req.puntuacionObtenida());
        }

        if (req.comentarioProfesor() != null) {
            resp.setComentarioProfesor(req.comentarioProfesor());
        }

        resp.setRequiereRevision(false);

        return ResponseEntity.ok(respuestaAlumnoRepository.save(resp));
    }

    public record RevisarRespuestaRequest(
            BigDecimal puntuacionObtenida,
            String comentarioProfesor
    ) {}
}
