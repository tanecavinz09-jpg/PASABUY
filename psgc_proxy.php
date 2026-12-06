<?php
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: public, max-age=3600");

$type = isset($_GET["type"]) ? $_GET["type"] : "";
$endpoints = array(
    "provinces" => "provinces/",
    "regions" => "regions/",
    "cities" => "cities-municipalities/"
);

if (isset($endpoints[$type])) {
    $path = $endpoints[$type];
} elseif ($type === "barangays") {
    $cityCode = isset($_GET["cityCode"]) ? $_GET["cityCode"] : "";
    if (!preg_match("/^[0-9]{9}$/", $cityCode)) {
        http_response_code(400);
        echo json_encode(array("error" => "A valid nine-digit city or municipality code is required."));
        exit;
    }
    $path = "cities-municipalities/" . $cityCode . "/barangays/";
} else {
    http_response_code(400);
    echo json_encode(array("error" => "Unsupported location data type."));
    exit;
}

$curl = curl_init("https://psgc.gitlab.io/api/" . $path);
if ($curl === false) {
    http_response_code(500);
    echo json_encode(array("error" => "Could not initialize the location service."));
    exit;
}

curl_setopt_array($curl, array(
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 8,
    CURLOPT_TIMEOUT => 20,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_HTTPHEADER => array("Accept: application/json")
));

$response = curl_exec($curl);
$status = curl_getinfo($curl, CURLINFO_HTTP_CODE);
$curlError = curl_error($curl);
curl_close($curl);

if ($response === false || $status < 200 || $status >= 300) {
    http_response_code(502);
    echo json_encode(array(
        "error" => "The Philippine location service could not be reached.",
        "details" => $curlError !== "" ? $curlError : "Upstream HTTP status " . $status
    ));
    exit;
}

json_decode($response);
if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(502);
    echo json_encode(array("error" => "The Philippine location service returned invalid data."));
    exit;
}

echo $response;
