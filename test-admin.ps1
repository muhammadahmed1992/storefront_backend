# Test Super Admin RBAC Implementation

Write-Host "=== Testing Super Admin Login ===" -ForegroundColor Cyan

# Login as super admin
$loginBody = @{
    email = 'admin@platform.com'
    password = 'SuperAdmin@123'
} | ConvertTo-Json

$loginResponse = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/login' `
    -Method POST `
    -Headers @{'Content-Type'='application/json';'X-Tenant-ID'='localhost'} `
    -Body $loginBody `
    -SessionVariable session `
    -UseBasicParsing

Write-Host "Login Response:" -ForegroundColor Green
$loginResponse.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
Write-Host ""

# Extract auth cookie
$authCookie = $session.Cookies.GetCookies('http://localhost:3000') | Where-Object { $_.Name -eq 'auth_token' }
Write-Host "Auth Cookie: $($authCookie.Value.Substring(0, 20))..." -ForegroundColor Yellow
Write-Host ""

# Test 1: Get all tenants
Write-Host "=== Test 1: Get All Tenants ===" -ForegroundColor Cyan
$tenantsResponse = Invoke-WebRequest -Uri 'http://localhost:3000/api/admin/tenants' `
    -Method GET `
    -WebSession $session `
    -UseBasicParsing

Write-Host "Tenants:" -ForegroundColor Green
$tenantsResponse.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
Write-Host ""

# Test 2: Get all platform features
Write-Host "=== Test 2: Get All Platform Features ===" -ForegroundColor Cyan
$featuresResponse = Invoke-WebRequest -Uri 'http://localhost:3000/api/admin/features' `
    -Method GET `
    -WebSession $session `
    -UseBasicParsing

Write-Host "Features:" -ForegroundColor Green
$featuresResponse.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
Write-Host ""

# Test 3: Get tenant features for tenant ID 1
Write-Host "=== Test 3: Get Tenant Features (Tenant ID 1) ===" -ForegroundColor Cyan
$tenantFeaturesResponse = Invoke-WebRequest -Uri 'http://localhost:3000/api/admin/tenants/1/features' `
    -Method GET `
    -WebSession $session `
    -UseBasicParsing

Write-Host "Tenant Features:" -ForegroundColor Green
$tenantFeaturesResponse.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
Write-Host ""

Write-Host "=== All Tests Completed ===" -ForegroundColor Cyan
