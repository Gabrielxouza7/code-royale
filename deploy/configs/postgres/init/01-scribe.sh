#!/bin/sh
# Creates the scribe's role and its databases: the one the service uses and
# an empty one for the integration tests, so they never touch real data.
# One database per service: nothing else connects to these.
set -eu

psql -v ON_ERROR_STOP=1 \
     -v password="$SCRIBE_DB_PASSWORD" \
     --username "$POSTGRES_USER" --dbname postgres <<'SQL'
CREATE ROLE scribe LOGIN PASSWORD :'password';
CREATE DATABASE scribe OWNER scribe;
REVOKE CONNECT ON DATABASE scribe FROM PUBLIC;

CREATE DATABASE scribe_test OWNER scribe;
REVOKE CONNECT ON DATABASE scribe_test FROM PUBLIC;
SQL
