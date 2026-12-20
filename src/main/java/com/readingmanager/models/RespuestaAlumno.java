package com.readingmanager.models;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "respuesta_alumno")
public class RespuestaAlumno {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "entrega_id", nullable = false)
    private Entrega entrega;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pregunta_id", nullable = false)
    private Pregunta pregunta;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "opcion_id")
    private OpcionRespuesta opcion;

    @Column(name = "respuesta_texto", columnDefinition = "TEXT")
    private String respuestaTexto;

    @Column(name = "puntuacion_max_snapshot", nullable = false, precision = 5, scale = 2)
    private BigDecimal puntuacionMaxSnapshot;

    @Column(name = "puntuacion_obtenida", precision = 5, scale = 2)
    private BigDecimal puntuacionObtenida;

    @Column(name = "requiere_revision", nullable = false)
    private Boolean requiereRevision = false;

    @Column(name = "comentario_profesor", length = 500)
    private String comentarioProfesor;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Entrega getEntrega() { return entrega; }
    public void setEntrega(Entrega entrega) { this.entrega = entrega; }
    public Pregunta getPregunta() { return pregunta; }
    public void setPregunta(Pregunta pregunta) { this.pregunta = pregunta; }
    public OpcionRespuesta getOpcion() { return opcion; }
    public void setOpcion(OpcionRespuesta opcion) { this.opcion = opcion; }
    public String getRespuestaTexto() { return respuestaTexto; }
    public void setRespuestaTexto(String respuestaTexto) { this.respuestaTexto = respuestaTexto; }
    public BigDecimal getPuntuacionMaxSnapshot() { return puntuacionMaxSnapshot; }
    public void setPuntuacionMaxSnapshot(BigDecimal puntuacionMaxSnapshot) { this.puntuacionMaxSnapshot = puntuacionMaxSnapshot; }
    public BigDecimal getPuntuacionObtenida() { return puntuacionObtenida; }
    public void setPuntuacionObtenida(BigDecimal puntuacionObtenida) { this.puntuacionObtenida = puntuacionObtenida; }
    public Boolean getRequiereRevision() { return requiereRevision; }
    public void setRequiereRevision(Boolean requiereRevision) { this.requiereRevision = requiereRevision; }
    public String getComentarioProfesor() { return comentarioProfesor; }
    public void setComentarioProfesor(String comentarioProfesor) { this.comentarioProfesor = comentarioProfesor; }
}
