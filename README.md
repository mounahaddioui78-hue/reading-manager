# Reading Manager

Aplicación web con Spring Boot, MySQL y frontend en HTML/JS para gestionar lecturas, preguntas, entregas por QR y consulta de resultados.

## Requisitos
- Docker Desktop (o motor Docker con Compose v2)
- Para ejecutar sin Docker: Java 21, Maven (o Eclipse con plugin de Maven) y MySQL 8+

## Configuración
Variables de entorno soportadas (con valores por defecto en `src/main/resources/application.properties`):

- `SERVER_PORT` (por defecto `8091`; en Docker Compose se fija en `8092`)
- `SPRING_DATASOURCE_URL` (por defecto `jdbc:mysql://localhost:3306/reading_manager?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true`)
- `SPRING_DATASOURCE_USERNAME` (por defecto `root`)
- `SPRING_DATASOURCE_PASSWORD` (vacío por defecto)
- `JPA_DDL_AUTO` (por defecto `validate`; en Docker Compose se usa `update`)

## Arranque con Docker Compose (recomendado)
1. Crea un archivo `.env` en la raíz del proyecto:
   ```env
   MYSQL_ROOT_PASSWORD=tu_clave
