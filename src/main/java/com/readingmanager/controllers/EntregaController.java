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
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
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

    @GetMapping("/{entregaId}/detalle")
    @Transactional(readOnly = true)
    public ResponseEntity<EntregaConCorreccionResponse> detalle(@PathVariable Long entregaId) {
        Entrega entrega = entregaRepository.findById(entregaId).orElse(null);
        if (entrega == null) {
            return ResponseEntity.notFound().build();
        }

        Long readingId = entrega.getReading() != null ? entrega.getReading().getId() : null;
        List<Pregunta> preguntas = readingId != null
                ? preguntaRepository.findByReadingIdOrderByOrdenAsc(readingId)
                : List.of();

        List<RespuestaAlumno> guardadas = respuestaAlumnoRepository.findByEntregaId(entregaId);
        List<DetallePreguntaResponse> detalle = new ArrayList<>();

        BigDecimal puntuacionMaxima = BigDecimal.ZERO;
        BigDecimal puntuacionObtenida = BigDecimal.ZERO;
        long pendientesRevision = 0;

        for (Pregunta pregunta : preguntas) {
            BigDecimal maxPuntos = pregunta.getPuntos() != null ? pregunta.getPuntos() : BigDecimal.ZERO;
            puntuacionMaxima = puntuacionMaxima.add(maxPuntos);

            RespuestaAlumno ra = guardadas.stream()
                    .filter(r -> r.getPregunta() != null && Objects.equals(r.getPregunta().getId(), pregunta.getId()))
                    .findFirst()
                    .orElse(null);

            List<OpcionRespuesta> opciones = opcionRespuestaRepository.findByPreguntaId(pregunta.getId());
            OpcionRespuesta correctaOp = opciones.stream()
                    .filter(o -> Boolean.TRUE.equals(o.getEsCorrecta()))
                    .findFirst()
                    .orElse(null);

            Long elegidaId = ra != null && ra.getOpcion() != null ? ra.getOpcion().getId() : null;
            OpcionRespuesta elegidaOp = elegidaId != null
                    ? opciones.stream()
                            .filter(o -> Objects.equals(o.getId(), elegidaId))
                            .findFirst()
                            .orElseGet(() -> opcionRespuestaRepository.findById(elegidaId).orElse(null))
                    : null;

            boolean esAbierta = "ABIERTA".equalsIgnoreCase(pregunta.getTipo());
            BigDecimal puntosObtenidos = ra != null && ra.getPuntuacionObtenida() != null
                    ? ra.getPuntuacionObtenida()
                    : BigDecimal.ZERO;
            puntuacionObtenida = puntuacionObtenida.add(puntosObtenidos);

            boolean pendiente = ra != null && Boolean.TRUE.equals(ra.getRequiereRevision());
            if (pendiente) pendientesRevision++;

            boolean acertada = !esAbierta && !pendiente
                    && ((elegidaOp != null && Boolean.TRUE.equals(elegidaOp.getEsCorrecta()))
                            || puntosObtenidos.compareTo(BigDecimal.ZERO) > 0);

            String respuestaTexto = ra != null ? ra.getRespuestaTexto() : null;
            if ((respuestaTexto == null || respuestaTexto.isBlank()) && elegidaOp != null) {
                respuestaTexto = elegidaOp.getTexto();
            }

            detalle.add(new DetallePreguntaResponse(
                    pregunta.getId(),
                    pregunta.getEnunciado(),
                    pregunta.getTipo(),
                    acertada,
                    pendiente,
                    puntosObtenidos,
                    maxPuntos,
                    elegidaId,
                    correctaOp != null ? correctaOp.getId() : null,
                    correctaOp != null ? correctaOp.getTexto() : null,
                    respuestaTexto
            ));
        }

        return ResponseEntity.ok(new EntregaConCorreccionResponse(
                entrega.getId(),
                readingId,
                entrega.getGrupo() != null ? entrega.getGrupo().getId() : null,
                entrega.getAlumnoNombre(),
                entrega.getCodigoConsultaHash(),
                entrega.getNumeroIntento(),
                puntuacionObtenida,
                puntuacionMaxima,
                pendientesRevision,
                detalle
        ));
    }

    @DeleteMapping("/{entregaId}")
    @Transactional
    public ResponseEntity<Void> eliminarEntrega(@PathVariable Long entregaId) {
        if (!entregaRepository.existsById(entregaId)) {
            return ResponseEntity.notFound().build();
        }
        respuestaAlumnoRepository.deleteAll(respuestaAlumnoRepository.findByEntregaId(entregaId));
        entregaRepository.deleteById(entregaId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping
    @Transactional
    public ResponseEntity<EntregaConCorreccionResponse> crear(@RequestBody CrearEntregaRequest req) {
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
            grupo = grupoRepository.findAll().stream().findFirst().orElse(null);
        }

        Entrega entrega = new Entrega();
        entrega.setReading(reading);
        entrega.setGrupo(grupo);
        entrega.setAlumnoNombre(req.alumnoNombre().trim());
        entrega.setCodigoConsultaHash(req.codigoConsultaHash().trim());
        entrega.setNumeroIntento(req.numeroIntento() != null ? req.numeroIntento() : 1);

        Entrega guardada = entregaRepository.save(entrega);

        List<Pregunta> preguntas = preguntaRepository.findByReadingIdOrderByOrdenAsc(reading.getId());
        List<RespuestaRequest> enviados = req.respuestas() != null ? req.respuestas() : List.of();
        List<DetallePreguntaResponse> detalle = new ArrayList<>();

        BigDecimal puntuacionMaxima = BigDecimal.ZERO;
        BigDecimal puntuacionObtenida = BigDecimal.ZERO;
        long pendientesRevision = 0;

        for (Pregunta pregunta : preguntas) {
            BigDecimal maxPuntos = pregunta.getPuntos() != null ? pregunta.getPuntos() : BigDecimal.ZERO;
            puntuacionMaxima = puntuacionMaxima.add(maxPuntos);

            RespuestaRequest rr = enviados.stream()
                    .filter(r -> Objects.equals(r.preguntaId(), pregunta.getId()))
                    .findFirst()
                    .orElse(null);

            List<OpcionRespuesta> opciones = opcionRespuestaRepository.findByPreguntaId(pregunta.getId());
            OpcionRespuesta correctaOp = opciones.stream()
                    .filter(o -> Boolean.TRUE.equals(o.getEsCorrecta()))
                    .findFirst()
                    .orElse(null);

            boolean esAbierta = "ABIERTA".equalsIgnoreCase(pregunta.getTipo());
            Long opcionElegidaId = rr != null ? rr.opcionId() : null;
            String respuestaTexto = rr != null ? rr.respuestaTexto() : null;

            RespuestaAlumno ra = new RespuestaAlumno();
            ra.setEntrega(guardada);
            ra.setPregunta(pregunta);
            ra.setPuntuacionMaxSnapshot(maxPuntos);

            boolean acertada = false;
            boolean pendiente = false;
            BigDecimal puntosObtenidos = BigDecimal.ZERO;
            OpcionRespuesta op = null;

            if (!esAbierta) {
                if (opcionElegidaId != null) {
                    op = opciones.stream()
                            .filter(o -> Objects.equals(o.getId(), opcionElegidaId))
                            .findFirst()
                            .orElseGet(() -> opcionRespuestaRepository.findById(opcionElegidaId).orElse(null));
                } else if (respuestaTexto != null && !respuestaTexto.isBlank()) {
                    String limpio = respuestaTexto.trim();
                    op = opciones.stream()
                            .filter(o -> o.getTexto() != null && o.getTexto().trim().equalsIgnoreCase(limpio))
                            .findFirst()
                            .orElse(null);
                }

                ra.setOpcion(op);
                if (respuestaTexto == null || respuestaTexto.isBlank()) {
                    respuestaTexto = op != null ? op.getTexto() : null;
                }
                ra.setRespuestaTexto(respuestaTexto);

                acertada = op != null && Boolean.TRUE.equals(op.getEsCorrecta());
                puntosObtenidos = acertada ? maxPuntos : BigDecimal.ZERO;
                ra.setRequiereRevision(false);
                ra.setPuntuacionObtenida(puntosObtenidos);
            } else {
                ra.setRespuestaTexto(respuestaTexto);
                pendiente = true;
                pendientesRevision++;
                ra.setRequiereRevision(true);
                ra.setPuntuacionObtenida(BigDecimal.ZERO);
            }

            respuestaAlumnoRepository.save(ra);
            puntuacionObtenida = puntuacionObtenida.add(puntosObtenidos);

            detalle.add(new DetallePreguntaResponse(
                    pregunta.getId(),
                    pregunta.getEnunciado(),
                    pregunta.getTipo(),
                    acertada,
                    pendiente,
                    puntosObtenidos,
                    maxPuntos,
                    op != null ? op.getId() : opcionElegidaId,
                    correctaOp != null ? correctaOp.getId() : null,
                    correctaOp != null ? correctaOp.getTexto() : null,
                    respuestaTexto
            ));
        }

        guardada.setNotaProvisional(puntuacionObtenida);
        entregaRepository.save(guardada);

        return ResponseEntity.ok(new EntregaConCorreccionResponse(
                guardada.getId(),
                reading.getId(),
                grupo != null ? grupo.getId() : null,
                guardada.getAlumnoNombre(),
                guardada.getCodigoConsultaHash(),
                guardada.getNumeroIntento(),
                puntuacionObtenida,
                puntuacionMaxima,
                pendientesRevision,
                detalle
        ));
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

    public record DetallePreguntaResponse(
            Long preguntaId,
            String enunciado,
            String tipo,
            boolean correcta,
            boolean pendienteRevision,
            BigDecimal puntosObtenidos,
            BigDecimal puntosMaximos,
            Long opcionElegidaId,
            Long opcionCorrectaId,
            String opcionCorrectaTexto,
            String respuestaTexto
    ) {}

    public record EntregaConCorreccionResponse(
            Long id,
            Long readingId,
            Long grupoId,
            String alumnoNombre,
            String codigoConsultaHash,
            Integer numeroIntento,
            BigDecimal puntuacionObtenida,
            BigDecimal puntuacionMaxima,
            long pendientesRevision,
            List<DetallePreguntaResponse> detalle
    ) {}
}
