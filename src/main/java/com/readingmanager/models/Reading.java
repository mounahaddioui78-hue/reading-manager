package com.readingmanager.models;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Entity
@Table(name = "reading")
public class Reading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "profesor_id", nullable = false)
    @JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
    private Profesor profesor;

    @Column(nullable = false, length = 200)
    private String titulo;

    @Column(name = "texto_ingles", columnDefinition = "MEDIUMTEXT", nullable = false)
    private String textoIngles;

    @Column(name = "token_qr", nullable = false, unique = true, length = 128)
    private String tokenQr;

    @Column(
        name = "estado",
        columnDefinition = "ENUM('DRAFT','SCHEDULED','PUBLISHED','CLOSED')",
        nullable = false
    )
    private String estado = "DRAFT";

    @Column(name = "fecha_apertura")
    private LocalDateTime fechaApertura;

    @Column(name = "fecha_cierre")
    private LocalDateTime fechaCierre;

    @Column(name = "intentos_maximos")
    private Integer intentosMaximos;

    @Column(name = "permite_borrador", nullable = false)
    private Boolean permiteBorrador = true;

    @Column(name = "mostrar_nota_inmediata", nullable = false)
    private Boolean mostrarNotaInmediata = false;

    @Column(name = "creado_en", nullable = false, updatable = false)
    private LocalDateTime creadoEn;

    @Column(name = "actualizado_en", nullable = false)
    private LocalDateTime actualizadoEn;

    @JsonIgnore
    @ManyToMany
    @JoinTable(
        name = "reading_grupo",
        joinColumns = @JoinColumn(name = "reading_id"),
        inverseJoinColumns = @JoinColumn(name = "grupo_id")
    )
    private Set<Grupo> gruposAutorizados = new HashSet<>();

    @PrePersist
    protected void onCreate() {
        LocalDateTime ahora = LocalDateTime.now();
        if (creadoEn == null) {
            creadoEn = ahora;
        }
        if (actualizadoEn == null) {
            actualizadoEn = ahora;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        actualizadoEn = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Profesor getProfesor() { return profesor; }
    public void setProfesor(Profesor profesor) { this.profesor = profesor; }
    public String getTitulo() { return titulo; }
    public void setTitulo(String titulo) { this.titulo = titulo; }
    public String getTextoIngles() { return textoIngles; }
    public void setTextoIngles(String textoIngles) { this.textoIngles = textoIngles; }
    public String getTokenQr() { return tokenQr; }
    public void setTokenQr(String tokenQr) { this.tokenQr = tokenQr; }
    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }
    public LocalDateTime getFechaApertura() { return fechaApertura; }
    public void setFechaApertura(LocalDateTime fechaApertura) { this.fechaApertura = fechaApertura; }
    public LocalDateTime getFechaCierre() { return fechaCierre; }
    public void setFechaCierre(LocalDateTime fechaCierre) { this.fechaCierre = fechaCierre; }
    public Integer getIntentosMaximos() { return intentosMaximos; }
    public void setIntentosMaximos(Integer intentosMaximos) { this.intentosMaximos = intentosMaximos; }
    public Boolean getPermiteBorrador() { return permiteBorrador; }
    public void setPermiteBorrador(Boolean permiteBorrador) { this.permiteBorrador = permiteBorrador; }
    public Boolean getMostrarNotaInmediata() { return mostrarNotaInmediata; }
    public void setMostrarNotaInmediata(Boolean mostrarNotaInmediata) { this.mostrarNotaInmediata = mostrarNotaInmediata; }
    public LocalDateTime getCreadoEn() { return creadoEn; }
    public void setCreadoEn(LocalDateTime creadoEn) { this.creadoEn = creadoEn; }
    public LocalDateTime getActualizadoEn() { return actualizadoEn; }
    public void setActualizadoEn(LocalDateTime actualizadoEn) { this.actualizadoEn = actualizadoEn; }
    public Set<Grupo> getGruposAutorizados() { return gruposAutorizados; }
    public void setGruposAutorizados(Set<Grupo> gruposAutorizados) { this.gruposAutorizados = gruposAutorizados; }
}

