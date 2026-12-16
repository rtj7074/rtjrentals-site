<?php
/**
 * Self-contained Bluehost cron script:
 * Pulls 180-day blocked dates & calendar min_stay from Hospitable Public API v2
 * and atomically writes /home2/rtjrenta/public_html/availability.json.
 *
 * Lives OUTSIDE public_html (e.g. /home2/rtjrenta/rtj-sync/sync-availability.php)
 * so the API token in config.php is never web-accessible.
 *
 * Cron schedule: every 4 hours (minute 0, hour every 4)
 *   /usr/local/bin/php /home2/rtjrenta/rtj-sync/sync-availability.php
 */

declare(strict_types=1);

$dir = __DIR__;
$configFile = $dir . '/config.php';
$unitsFile  = $dir . '/units.json';
$outFile    = $argv[1] ?? '/home2/rtjrenta/public_html/availability.json';

if (!file_exists($configFile) || !file_exists($unitsFile)) {
    fwrite(STDERR, "Missing config.php or units.json in {$dir}\n");
    exit(1);
}

$config = require $configFile;
$token  = trim((string)($config['token'] ?? ''));
if ($token === '') {
    fwrite(STDERR, "Empty Hospitable API token in config.php\n");
    exit(1);
}

$siteUnits = json_decode((string)file_get_contents($unitsFile), true);
if (!is_array($siteUnits) || empty($siteUnits)) {
    fwrite(STDERR, "Invalid units.json\n");
    exit(1);
}

function norm(string $s): string {
    return trim((string)preg_replace('/[^a-z0-9]+/', ' ', strtolower($s)));
}

function addDays(string $iso, int $days): string {
    $dt = new DateTimeImmutable($iso . 'T00:00:00Z');
    return $dt->modify(($days >= 0 ? '+' : '') . $days . ' days')->format('Y-m-d');
}

function collapseRanges(array $dates): array {
    $unique = array_values(array_unique($dates));
    sort($unique);
    if (empty($unique)) return [];
    $ranges = [];
    $start = $unique[0];
    $prev  = $unique[0];
    for ($i = 1, $n = count($unique); $i < $n; $i++) {
        if ($unique[$i] === addDays($prev, 1)) {
            $prev = $unique[$i];
        } else {
            $ranges[] = [$start, addDays($prev, 1)];
            $start = $unique[$i];
            $prev  = $unique[$i];
        }
    }
    $ranges[] = [$start, addDays($prev, 1)];
    return $ranges;
}

function modeMinStay(array $days): int {
    $counts = [];
    foreach ($days as $d) {
        $v = (int)($d['min_stay'] ?? 0);
        if ($v > 0) $counts[$v] = ($counts[$v] ?? 0) + 1;
    }
    if (empty($counts)) return max(1, (int)($days[0]['min_stay'] ?? 1));
    uksort($counts, static function ($a, $b) use ($counts) {
        return ($counts[$b] <=> $counts[$a]) ?: ($a <=> $b);
    });
    return (int)array_key_first($counts);
}

function apiGet(string $endpoint, string $token, int $retries = 2): array {
    $url = 'https://public.api.hospitable.com/v2' . $endpoint;
    for ($attempt = 0; $attempt <= $retries; $attempt++) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_IPRESOLVE      => CURL_IPRESOLVE_V4,
            CURLOPT_HTTPHEADER     => [
                'Authorization: Bearer ' . $token,
                'Accept: application/json',
            ],
        ]);
        $body = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err  = curl_error($ch);
        curl_close($ch);

        if ($body !== false && $code >= 200 && $code < 300) {
            $json = json_decode($body, true);
            if (is_array($json)) return $json;
        }
        if ($attempt < $retries && ($code >= 500 || $body === false)) {
            usleep(800000 * ($attempt + 1));
            continue;
        }
        throw new RuntimeException("Hospitable API error ({$code}) on {$endpoint}: " . ($err ?: substr((string)$body, 0, 200)));
    }
    throw new RuntimeException("Hospitable API failed on {$endpoint}");
}

$startDate = gmdate('Y-m-d');
$endDate   = addDays($startDate, 180);

$propsResp = apiGet('/properties?per_page=50&page=1', $token);
$apiProps  = $propsResp['data'] ?? [];
$byName    = [];
foreach ($apiProps as $ap) {
    if (!empty($ap['public_name'])) $byName[norm((string)$ap['public_name'])] = $ap;
    if (!empty($ap['name']))        $byName[norm((string)$ap['name'])]        = $ap;
}

$blocked = [];
$units   = [];

foreach ($siteUnits as $u) {
    $match = $byName[norm($u['title'])] ?? ($byName[norm($u['nickname'] ?? '')] ?? null);
    if (!$match) {
        throw new RuntimeException("Could not match property {$u['slug']} in Hospitable API — aborting without overwriting.");
    }

    $cal  = apiGet("/properties/{$match['id']}/calendar?start_date={$startDate}&end_date={$endDate}", $token);
    $days = $cal['data']['days'] ?? $cal['data'] ?? null;
    if (!is_array($days) || empty($days)) {
        throw new RuntimeException("Empty calendar for {$u['slug']} — aborting without overwriting.");
    }

    $unavail = [];
    foreach ($days as $d) {
        if (isset($d['status']['available']) && $d['status']['available'] === false && !empty($d['date'])) {
            $unavail[] = (string)$d['date'];
        }
    }

    $blocked[$u['slug']] = collapseRanges($unavail);
    $units[] = [
        'slug'      => $u['slug'],
        'title'     => $u['title'],
        'city'      => $u['city'],
        'beds'      => (int)$u['beds'],
        'maxGuests' => (int)$u['maxGuests'],
        'minStay'   => modeMinStay($days),
        'photo'     => $u['photo'],
    ];
}

$payload = json_encode([
    'updatedAt' => gmdate('c'),
    'window'    => [$startDate, $endDate],
    'units'     => $units,
    'blocked'   => $blocked,
], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

$tmpFile = $outFile . '.tmp';
if (file_put_contents($tmpFile, $payload) === false || !rename($tmpFile, $outFile)) {
    throw new RuntimeException("Failed to write {$outFile}");
}

echo "Synced " . count($units) . " units -> {$outFile}\n";
