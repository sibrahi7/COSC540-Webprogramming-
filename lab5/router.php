
<?php
// COSC 436 Assignment 5 — Salma Ibrahim

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

$files = [
    '/' => ['index.html', 'text/html'],
    '/index.html' => ['index.html', 'text/html'],
    '/client.js' => ['client.js', 'application/javascript'],
    '/style.css' => ['style.css', 'text/css']
];

if (!isset($files[$path])) {
    http_response_code(404);
    echo 'Not found';
    exit;
}

[$file, $type] = $files[$path];

header('Content-Type: ' . $type . '; charset=UTF-8');

readfile(__DIR__ . '/' . $file);
