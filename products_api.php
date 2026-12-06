<?php
header("Content-Type: application/json; charset=utf-8");
header("Cache-Control: no-store");

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    header("Allow: GET");
    respond(405, array("error" => "Method not allowed."));
}

try {
    require __DIR__ . "/db_connect.php";
    $result = $conn->query(
        "SELECT id, product_name, store_name, category, description, price, image_url
         FROM products
         WHERE status = 'active'
         ORDER BY product_name, store_name"
    );
    $products = array();
    while ($product = $result->fetch_assoc()) {
        $products[] = $product;
    }

    echo json_encode($products);
} catch (Throwable $exception) {
    error_log("Product catalog API error: " . $exception->getMessage());
    respond(500, array("error" => "Could not load products from the database."));
}
