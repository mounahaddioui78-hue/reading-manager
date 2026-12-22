package com.readingmanager.controllers;

import com.readingmanager.models.Entrega;
import com.readingmanager.models.Grupo;
import com.readingmanager.models.OpcionRespuesta;
import com.readingmanager.models.Pregunta;
import com.readingmanager.models.Reading;
import com.readingmanager.models.RespuestaAlumno;
import com.readingmanager.repositories.EntregaRepository;
import com.readingmanager.repositories.GrupoRepository;
import com.readingmanager.repositories.OpcionRespuestaRepository;
import com.readingmanager.repositories.PreguntaRepository;
import com.readingmanager.repositories.ReadingRepository;
import com.readingmanager.repositories.RespuestaAlumnoRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/entregas")
public class EntregaController {

    private final EntregaRepository entregaRepository;
    private final ReadingRepository readingRepository;
    private final GrupoRepository grupoRepository;
    private final PreguntaRepository preguntaRepository;
    private final OpcionRespuestaRepository opcionRespuestaRepository;
    private final RespuestaAlumnoRepository respuestaAlumnoRepository;

    public EntregaController(
            EntregaRepository entregaRepository,
            ReadingRepository readingRepository,
            GrupoRepository grupoRepository,
            PreguntaRepository preguntaRepository,
            OpcionRespuestaRepository opcionRespuestaRepository,
            RespuestaAlumnoRepository respuestaAlumnoRepository) {
        this.entregaRepository = entregaRepository;
        this.readingRepository = readingRepository;
        this.grupoRepository = grupoRepository;
        this.preguntaRepository = preguntaRepository;
        this.opcionRespuestaRepository = opcionRespuestaRepository;
        this.respuestaAlumnoRepository = respuestaAlumnoRepository;
    }

    @GetMapping("/reading/{readingId}")
    public ResponseEntity<List<EntregaResponse>> listarPorLectura(@PathVariable Long readingId) {
        List<EntregaResponse> lista = entregaRepository.findByReadingId(readingId).stream()
                .map(EntregaResponse::fromEntity)
                .toList();
        return ResponseEntity.ok(lista);
    }

    @GetMapping("/codigo/{codigo}")
    public ResponseEntity<EntregaResponse> buscarPorCodigo(@PathVariable String codigo) {
        return entregaRepository.findByCodigoConsultaHash(codigo)
                .map(EntregaResponse::fromEntity)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{entregaId}/resumen")
    public ResponseEntity<ResumenEntregaResponse> resumen(@PathVariable Long entregaId) {
        Entrega entrega = entregaRepository.findById(entregaId).orElse(null);
        if (entrega == null) {
            return ResponseEntity.notFound().build();
        }

        List<Pregunta> preguntas = preguntaRepository.findByReadingIdOrderByOrdenAsc(entrega.getReading().getId());
        BigDecimal max = preguntas.stream()
                .map(p -> p.getPuntos() != null ? p.getPuntos() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<RespuestaAlumno> respuestas = respuestaAlumnoRepository.findByEntregaId(entregaId);
        BigDecimal obtenida = respuestas.stream()
                .map(r -> r.getPuntuacionObtenida() != null ? r.getPuntuacionObtenida() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long pendientes = respuestas.stream()
                .filter(r -> r.getRequiereRevision() != null && r.getRequiereRevision())
                .count();

        return ResponseEntity.ok(new ResumenEntregaResponse(entrega.getId(), obtenida, max, pendientes));
    }

    @PostMapping
    public ResponseEntity<EntregaResponse> crear(@RequestBody CrearEntregaRequest req) {
        Reading reading = null;
        if (req.readingId() != null) {
            reading = readingRepository.findById(req.readingId())
                    .orElseThrow(() -> new IllegalArgumentException("La lectura indicada no existe."));
        } else if (req.tokenQr() != null && !req.tokenQr().isBlank()) {
            reading = readingRepository.findByTokenQr(req.tokenQr().trim())
                    .orElseThrow(() -> new IllegalArgumentException("No existe lectura para ese QR."));
        } else {
            throw new IllegalArgumentException("Falta readingId o tokenQr.");
        }

        if (req.alumnoNombre() == null || req.alumnoNombre().isBlank()) {
            throw new IllegalArgumentException("El nombre del alumno es obligatorio.");
        }
        if (req.codigoConsultaHash() == null || req.codigoConsultaHash().isBlank()) {
            throw new IllegalArgumentException("El código de consulta es obligatorio.");
        }

        Grupo grupo = null;
        if (req.grupoId() != null) {
            grupo = grupoRepository.findById(req.grupoId())
                    .orElseThrow(() -> new IllegalArgumentException("El grupo indicado no existe."));
        } else {
            // Auto-resolve a default group so the student only needs to scan QR + enter name
            grupo = grupoRepository.findAll().stream().findFirst().orElse(null);
        }

        Entrega entrega = new Entrega();
        entrega.setReading(reading);
        entrega.setGrupo(grupo);
        entrega.setAlumnoNombre(req.alumnoNombre().trim());
        entrega.setCodigoConsultaHash(req.codigoConsultaHash().trim());
        entrega.setNumeroIntento(req.numeroIntento() != null ? req.numeroIntento() : 1);

        Entrega guardada = entregaRepository.save(entrega);

        if (req.respuestas() != null) {
            for (RespuestaRequest rr : req.respuestas()) {
                if (rr.preguntaId() == null) continue;
                Pregunta pregunta = preguntaRepository.findById(rr.preguntaId()).orElse(null);
                if (pregunta == null) continue;

                RespuestaAlumno ra = new RespuestaAlumno();
                ra.setEntrega(guardada);
                ra.setPregunta(pregunta);
                ra.setRespuestaTexto(rr.respuestaTexto());

                if (rr.opcionId() != null) {
                    OpcionRespuesta op = opcionRespuestaRepository.findById(rr.opcionId()).orElse(null);
                    boolean correcta = op != null && Boolean.TRUE.equals(op.getEsCorrecta());
                    ra.setRequiereRevision(false);
                    ra.setPuntuacionObtenida(
                            correcta && pregunta.getPuntos() != null ? pregunta.getPuntos() : BigDecimal.ZERO
                    );
                } else {
                    ra.setRequiereRevision(true);
                    ra.setPuntuacionObtenida(BigDecimal.ZERO);
                }

                respuestaAlumnoRepository.save(ra);
            }
        }

        return ResponseEntity.ok(EntregaResponse.fromEntity(guardada));
    }

    public record RespuestaRequest(Long preguntaId, Long opcionId, String respuestaTexto) {}

    public record CrearEntregaRequest(
            Long readingId,
            String tokenQr,
            Long grupoId,
            String alumnoNombre,
            String codigoConsultaHash,
            Integer numeroIntento,
            List<RespuestaRequest> respuestas
    ) {}

    public record EntregaResponse(
            Long id,
            Long readingId,
            Long grupoId,
            String alumnoNombre,
            String codigoConsultaHash,
            Integer numeroIntento
    ) {
        public static EntregaResponse fromEntity(Entrega e) {
            return new EntregaResponse(
                    e.getId(),
                    e.getReading() != null ? e.getReading().getId() : null,
                    e.getGrupo() != null ? e.getGrupo().getId() : null,
                    e.getAlumnoNombre(),
                    e.getCodigoConsultaHash(),
                    e.getNumeroIntento()
            );
        }
    }

    public record ResumenEntregaResponse(
            Long entregaId,
            BigDecimal puntuacionObtenida,
            BigDecimal puntuacionMaxima,
            long pendientesRevision
    ) {}
}
