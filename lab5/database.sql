-- COSC 436 Assignment 5
-- Salma Ibrahim
-- PHP WebSocket Tic-Tac-Toe

CREATE DATABASE IF NOT EXISTS `436db_lab5`;
USE `436db_lab5`;

CREATE TABLE IF NOT EXISTS users (
    screenname VARCHAR(25) PRIMARY KEY,
    datetime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS players (
    `x-player` VARCHAR(25) NOT NULL DEFAULT '',
    `o-player` VARCHAR(25) NOT NULL DEFAULT ''
);