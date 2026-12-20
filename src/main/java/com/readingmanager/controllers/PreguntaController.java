package com.readingmanager.controllers;

import com.readingmanager.models.OpcionRespuesta;
import com.readingmanager.models.Pregunta;
import com.readingmanager.models.Reading;
import com.readingmanager.repositories.OpcionRespuestaRepository;
import com.readingmanager.repositories.PreguntaRepository;
import com.readingmanager.repositories.ReadingRepository;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/readings/{readingId}/preguntas")
public class PreguntaController {

    private final ReadingRepository readingRepository;
    private final PreguntaRepository preguntaRepository;
    private final OpcionRespuestaRepository opcionRespuestaRepository;

    public PreguntaController(
            ReadingRepository readingRepository,
            PreguntaRepository preguntaRepository,
            OpcionRespuestaRepository opcionRespuestaRepository) {
        this.readingRepository = readingRepository;
        this.preguntaRepository = preguntaRepository;
        this.opcionRespuestaRepository = opcionRespuestaRepository;
    }

    @GetMapping
    public ResponseEntity<List<PreguntaResponse>> listar(@PathVariable Long readingId) {
        if (!readingRepository.existsById(readingId)) {
            return ResponseEntity.notFound().build();
        }
        List<PreguntaResponse> respuesta = preguntaRepository
                .findByReadingIdOrderByOrdenAsc(readingId)
                .stream()
                .map(p -> {
                    List<OpcionResponse> ops = opcionRespuestaRepository
                            .findByPreguntaId(p.getId())
                            .stream()
                            .map(o -> new OpcionResponse(o.getId(), o.getTexto(), o.getEsCorrecta()))
                            .toList();
                    return PreguntaResponse.fromEntity(p, ops);
                })
                .toList();
        return ResponseEntity.ok(respuesta);
    }

    @PostMapping
    public ResponseEntity<PreguntaResponse> crear(
            @PathVariable Long readingId,
            @RequestBody CrearPreguntaRequest req) {
        Reading reading = readingRepository.findById(readingId).orElse(null);
        if (reading == null) {
            return ResponseEntity.notFound().build();
        }

        Pregunta pregunta = new Pregunta();
        pregunta.setReading(reading);
        pregunta.setOrden(req.orden() != null ? req.orden() : 1);
        pregunta.setEnunciado(req.enunciado());
        if (req.tipo() != null && !req.tipo().isBlank()) {
            pregunta.setTipo(req.tipo());
        }
        if (req.puntos() != null) {
            pregunta.setPuntos(req.puntos());
        }

        Pregunta guardada = preguntaRepository.save(pregunta);
        List<OpcionResponse> opcionesGuardadas = new ArrayList<>();

        if (req.opciones() != null) {
            for (OpcionRequest op : req.opciones()) {
                if (op.texto() == null || op.texto().isBlank()) {
                    continue;
                }
                OpcionRespuesta opcion = new OpcionRespuesta();
                opcion.setPregunta(guardada);
                opcion.setTexto(op.texto().trim());
                opcion.setEsCorrecta(Boolean.TRUE.equals(op.correcta()));
                OpcionRespuesta savedOp = opcionRespuestaRepository.save(opcion);
                opcionesGuardadas.add(new OpcionResponse(
                        savedOp.getId(),
                        savedOp.getTexto(),
                        savedOp.getEsCorrecta()
                ));
            }
        }

        return ResponseEntity.ok(PreguntaResponse.fromEntity(guardada, opcionesGuardadas));
    }

    public record OpcionRequest(String texto, Boolean correcta) {}

    public record CrearPreguntaRequest(
            Integer orden,
            String enunciado,
            String tipo,
            BigDecimal puntos,
            List<OpcionRequest> opciones
    ) {}

    public record OpcionResponse(Long id, String texto, Boolean esCorrecta) {}

    public record PreguntaResponse(
            Long id,
            Long readingId,
            Integer orden,
            String enunciado,
            String tipo,
            BigDecimal puntos,
            List<OpcionResponse> opciones
    ) {
        public static PreguntaResponse fromEntity(Pregunta p, List<OpcionResponse> opciones) {
            return new PreguntaResponse(
                    p.getId(),
                    p.getReading() != null ? p.getReading().getId() : null,
                    p.getOrden(),
                    p.getEnunciado(),
                    p.getTipo(),
                    p.getPuntos(),
                    opciones != null ? opciones : List.of()
            );
        }
    }
}

