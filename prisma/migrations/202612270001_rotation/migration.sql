CREATE TABLE question_play (
  game TEXT NOT NULL, question TEXT NOT NULL, host TEXT NOT NULL,
  started BIGINT NOT NULL, shown BIGINT NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0, misses INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (game, question)
);
CREATE INDEX question_play_host_started_idx ON question_play(host, started);
CREATE TABLE rotation_config (id INTEGER PRIMARY KEY, cooldown INTEGER NOT NULL);
