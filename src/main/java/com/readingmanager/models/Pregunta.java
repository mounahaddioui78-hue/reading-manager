package com.readingmanager.models;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "pregunta")
public class Pregunta {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reading_id", nullable = false)
    private Reading reading;

    @Column(nullable = false)
    private Integer orden = 1;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String enunciado;

    @Column(
        name = "tipo",
        columnDefinition = "ENUM('MC','TF','FILL','SHORT','LONG')",
        nullable = false
    )
    private String tipo;

    @Column(name = "puntuacion", nullable = false, precision = 5, scale = 2)
    private BigDecimal puntuacion = BigDecimal.ONE;

    @Column(name = "respuesta_exacta", length = 500)
    private String respuestaExacta;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Reading getReading() { return reading; }
    public void setReading(Reading reading) { this.reading = reading; }
    public Integer getOrden() { return orden; }
    public void setOrden(Integer orden) { this.orden = orden; }
    public String getEnunciado() { return enunciado; }
    public void setEnunciado(String enunciado) { this.enunciado = enunciado; }
    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }
    public BigDecimal getPuntos() { return puntuacion; }
    public void setPuntos(BigDecimal puntuacion) { this.puntuacion = puntuacion; }
    public BigDecimal getPuntuacion() { return puntuacion; }
    public void setPuntuacion(BigDecimal puntuacion) { this.puntuacion = puntuacion; }
    public String getRespuestaExacta() { return respuestaExacta; }
    public void setRespuestaExacta(String respuestaExacta) { this.respuestaExacta = respuestaExacta; }
}
