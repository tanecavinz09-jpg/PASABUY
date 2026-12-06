<?php
header("Content-Type: application/json; charset=utf-8");

function respond($status, $data)
{
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    header("Allow: POST");
    respond(405, array("error" => "Method not allowed."));
}

$rawInput = file_get_contents("php://input");
$input = json_decode($rawInput, true);
if (!is_array($input)) {
    respond(400, array("error" => "Invalid request."));
}

$action = isset($input["action"]) ? $input["action"] : "";
$accountEmail = isset($input["email"]) && is_string($input["email"]) ? strtolower(trim($input["email"])) : "";
$accountPassword = isset($input["password"]) && is_string($input["password"]) ? $input["password"] : "";

try {
    require __DIR__ . "/db_connect.php";

    if ($action === "signup") {
        $accountUsername = isset($input["username"]) && is_string($input["username"]) ? trim($input["username"]) : "";
        $role = isset($input["role"]) ? $input["role"] : "";

        if ($accountUsername === "" || strlen($accountUsername) > 100 || strlen($accountEmail) > 100 || !filter_var($accountEmail, FILTER_VALIDATE_EMAIL)) {
            respond(400, array("error" => "Enter a valid username and email address."));
        }
        if (strlen($accountPassword) < 4) {
            respond(400, array("error" => "Password needs at least 4 characters."));
        }
        if ($role !== "customer" && $role !== "pasabuyer") {
            respond(400, array("error" => "Choose a valid account type."));
        }

        $passwordHash = password_hash($accountPassword, PASSWORD_DEFAULT);
        $fullName = "";
        $stmt = $conn->prepare(
            "INSERT INTO `user` (username, fullname, email, password, role) VALUES (?, ?, ?, ?, ?)"
        );
        $stmt->bind_param("sssss", $accountUsername, $fullName, $accountEmail, $passwordHash, $role);

        try {
            $stmt->execute();
        } catch (mysqli_sql_exception $exception) {
            if ($exception->getCode() === 1062) {
                respond(409, array("error" => "That username or email is already registered."));
            }
            throw $exception;
        }

        respond(201, array("message" => "Account created."));
    }

    if ($action === "login") {
        if (!filter_var($accountEmail, FILTER_VALIDATE_EMAIL) || $accountPassword === "") {
            respond(400, array("error" => "Enter your email address and password."));
        }

        $stmt = $conn->prepare(
            "SELECT username, password, role FROM `user` WHERE email = ? LIMIT 1"
        );
        $stmt->bind_param("s", $accountEmail);
        $stmt->execute();
        $stmt->bind_result($username, $passwordHash, $role);

        if (!$stmt->fetch() || !password_verify($accountPassword, $passwordHash)) {
            respond(401, array("error" => "Wrong email or password."));
        }

        respond(200, array("user" => array("u" => $username, "role" => $role)));
    }

    respond(400, array("error" => "Unknown authentication action."));
} catch (Throwable $exception) {
    error_log("Authentication API error: " . $exception->getMessage());
    respond(500, array("error" => "Could not connect to the database. Check your MySQL settings."));
}
