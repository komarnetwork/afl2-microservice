FROM postgres:17-alpine

# Semua file di /docker-entrypoint-initdb.d dijalankan saat database pertama kali dibuat.
COPY init.sql /docker-entrypoint-initdb.d/01-init.sql
