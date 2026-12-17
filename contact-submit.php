<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Method not allowed.']);
    exit;
}

// Honeypot anti-spam trap: silently succeed if filled by a bot
if (trim((string)($_POST['website'] ?? '')) !== '') {
    echo json_encode(['ok' => true]);
    exit;
}

// Lightweight IP sliding-window rate limit (max 5 submissions per 10 minutes)
$ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$rateFile = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'rtj_contact_' . hash('sha256', $ip) . '.json';
$now = time();
$window = 600;
$maxRequests = 5;
$timestamps = [];
if (is_file($rateFile)) {
    $decoded = json_decode((string)@file_get_contents($rateFile), true);
    if (is_array($decoded)) {
        $timestamps = array_values(array_filter($decoded, static fn($t) => is_int($t) && ($now - $t) < $window));
    }
}
if (count($timestamps) >= $maxRequests) {
    http_response_code(429);
    echo json_encode(['ok' => false, 'error' => 'Too many inquiries submitted recently. Please wait a few minutes or call 770-990-7672.']);
    exit;
}
$timestamps[] = $now;
@file_put_contents($rateFile, json_encode($timestamps), LOCK_EX);

$cleanLine = static function (string $v, int $max = 160): string {
    $v = preg_replace('/[\r\n]+/', ' ', trim($v)) ?? '';
    return mb_substr($v, 0, $max);
};

$name     = $cleanLine((string)($_POST['name'] ?? ''), 120);
$email    = $cleanLine((string)($_POST['email'] ?? ''), 160);
$phone    = $cleanLine((string)($_POST['phone'] ?? ''), 40);
$stayType = $cleanLine((string)($_POST['stay_type'] ?? 'General'), 80);
$market   = $cleanLine((string)($_POST['market'] ?? 'Not sure yet'), 80);
$dates    = $cleanLine((string)($_POST['dates'] ?? 'Flexible'), 120);
$message  = mb_substr(trim((string)($_POST['message'] ?? '')), 0, 4000);

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || $message === '') {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Please enter your name, a valid email address, and a message.']);
    exit;
}

$to      = 'info@rtjrentals.com';
$subject = "RTJ Rentals Inquiry - {$stayType}";
$body    = "Name: {$name}\n"
         . "Email: {$email}\n"
         . "Phone: " . ($phone !== '' ? $phone : 'N/A') . "\n"
         . "Stay Type: {$stayType}\n"
         . "Market: {$market}\n"
         . "Dates / Guests: " . ($dates !== '' ? $dates : 'Flexible') . "\n\n"
         . "Message:\n{$message}\n";

$headers = [
    'From: RTJ Rentals Website <no-reply@rtjrentals.com>',
    "Reply-To: {$email}",
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
];

$sent = @mail($to, $subject, $body, implode("\r\n", $headers));

if (!$sent) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Could not send email right now. Please email info@rtjrentals.com or call 770-990-7672.']);
    exit;
}

echo json_encode(['ok' => true]);
