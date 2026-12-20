package com.readingmanager.models;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "entrega")
public class Entrega {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reading_id", nullable = false)
    private Reading reading;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "grupo_id", nullable = false)
    private Grupo grupo;

    @Column(name = "alumno_nombre", nullable = false, length = 160)
    private String alumnoNombre;

    @Column(name = "numero_intento", nullable = false)
    private Integer numeroIntento = 1;

    @Column(
        name = "estado",
        columnDefinition = "ENUM('DRAFT','SUBMITTED','PENDING_MANUAL','GRADED')",
        nullable = false,
        length = 20
    )
    private String estado = "DRAFT";

    @Column(name = "nota_provisional", precision = 6, scale = 2)
    private BigDecimal notaProvisional;

    @Column(name = "nota_final", precision = 6, scale = 2)
    private BigDecimal notaFinal;

    @Column(
        name = "codigo_consulta_hash",
        columnDefinition = "CHAR(64)",
        nullable = false,
        unique = true,
        length = 64
    )
    private String codigoConsultaHash;

    @Column(name = "iniciado_en", nullable = false, updatable = false)
    private LocalDateTime iniciadoEn;

    @Column(name = "entregado_en")
    private LocalDateTime entregadoEn;

    @Column(name = "corregido_en")
    private LocalDateTime corregidoEn;

    @PrePersist
    protected void onCreate() {
        if (iniciadoEn == null) {
            iniciadoEn = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Reading getReading() { return reading; }
    public void setReading(Reading reading) { this.reading = reading; }
    public Grupo getGrupo() { return grupo; }
    public void setGrupo(Grupo grupo) { this.grupo = grupo; }
    public String getAlumnoNombre() { return alumnoNombre; }
    public void setAlumnoNombre(String alumnoNombre) { this.alumnoNombre = alumnoNombre; }
    public Integer getNumeroIntento() { return numeroIntento; }
    public void setNumeroIntento(Integer numeroIntento) { this.numeroIntento = numeroIntento; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public BigDecimal getNotaProvisional() { return notaProvisional; }
    public void setNotaProvisional(BigDecimal notaProvisional) { this.notaProvisional = notaProvisional; }
    public BigDecimal getNotaFinal() { return notaFinal; }
    public void setNotaFinal(BigDecimal notaFinal) { this.notaFinal = notaFinal; }
    public String getCodigoConsultaHash() { return codigoConsultaHash; }
    public void setCodigoConsultaHash(String codigoConsultaHash) { this.codigoConsultaHash = codigoConsultaHash; }
    public LocalDateTime getIniciadoEn() { return iniciadoEn; }
    public void setIniciadoEn(LocalDateTime iniciadoEn) { this.iniciadoEn = iniciadoEn; }
    public LocalDateTime getEntregadoEn() { return entregadoEn; }
    public void setEntregadoEn(LocalDateTime entregadoEn) { this.entregadoEn = entregadoEn; }
    public LocalDateTime getCorregidoEn() { return corregidoEn; }
    public void setCorregidoEn(LocalDateTime corregidoEn) { this.corregidoEn = corregidoEn; }
}
