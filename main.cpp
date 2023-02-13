/*******************************************************************************************
*
*   raylib [shaders] example - Raymarching shapes generation
*
*   NOTE: This example requires raylib OpenGL 3.3 for shaders support and only #version 330
*         is currently supported. OpenGL ES 2.0 platforms are not supported at the moment.
*
*   Example originally created with raylib 2.0, last time updated with raylib 4.2
*
*   Example licensed under an unmodified zlib/libpng license, which is an OSI-certified,
*   BSD-like license that allows static linking with closed source software
*
*   Copyright (c) 2018-2023 Ramon Santamaria (@raysan5)
*
********************************************************************************************/
#include <cmath>
#define CAMERA_IMPLEMENTATION

#include <raylib.h>
#include <raymath.h>


#if defined(PLATFORM_DESKTOP)
    #define GLSL_VERSION            330
#else   // PLATFORM_RPI, PLATFORM_ANDROID, PLATFORM_WEB -> Not supported at this moment
    #define GLSL_VERSION            100
#endif

Vector3& operator+=(Vector3& th, const Vector3& other){return th = Vector3Add(th,other);}
Vector3& operator-=(Vector3& th, const Vector3& other){return th = Vector3Subtract(th,other);}
Vector3 operator*(const Vector3& v, const float& scale){return Vector3Scale(v,scale);}
Vector3 operator-(const Vector3& a, const Vector3& b){return Vector3Subtract(a,b);}

const int screenWidth = 2560;
const int screenHeight = 1440;

const float mouseRotationScale = PI * 0.9;
const float cameraUnit = .1;

void cameraMovement(Vector3& cam, Vector3& target)
{
    Vector3 right = Vector3Normalize(Vector3CrossProduct({0,1,0},target));
    Vector3 up = Vector3Normalize(Vector3CrossProduct(target,right)); 
    
    if(IsKeyDown(KEY_W))
        cam -= target*cameraUnit;
    if(IsKeyDown(KEY_S))
        cam += target*cameraUnit;
    if(IsKeyDown(KEY_A))
        cam -= right*cameraUnit;
    if(IsKeyDown(KEY_D))
        cam += right*cameraUnit;
    if(IsKeyDown(KEY_Q))
        cam.y+=cameraUnit;
    if(IsKeyDown(KEY_E))
        cam.y-=cameraUnit;

    float mouseDeltaX = -GetMouseDelta().x/GetScreenWidth() * mouseRotationScale;
    float mouseDeltaY = GetMouseDelta().y/GetScreenHeight() * mouseRotationScale;

    target = Vector3RotateByAxisAngle(target, up, mouseDeltaX);
    // target = Vector3RotateByAxisAngle(target, right, mouseDeltaY);
    
    
    if(IsKeyDown(KEY_UP))
        target.x+=cameraUnit;
    if(IsKeyDown(KEY_DOWN))
        target.x-=cameraUnit;
    if(IsKeyDown(KEY_LEFT))
        target.z-=cameraUnit;
    if(IsKeyDown(KEY_RIGHT))
        target.z+=cameraUnit;
}

//------------------------------------------------------------------------------------
// Program main entry point
//------------------------------------------------------------------------------------
int main(void)
{
    // Initialization
    //--------------------------------------------------------------------------------------

    SetConfigFlags(FLAG_WINDOW_RESIZABLE);
    InitWindow(screenWidth, screenHeight, "raylib [shaders] example - raymarching shapes");

    Camera camera = { 0 };
    camera.position = (Vector3){ 0.f, 0.f, 1.f };    // Camera position
    camera.target = (Vector3){ 0.0f, 0.0f, 1.0f };      // Camera looking at point
    camera.up = (Vector3){ 0.0f, 1.0f, 0.0f };          // Camera up vector (rotation towards target)
    camera.fovy = 65.0f;                                // Camera field-of-view Y

    Vector3 cameraVec = {0,0,1};
    Vector3 cameraDir = {0,0,0};

    SetCameraMode(camera, CAMERA_FREE);                 // Set camera mode
    DisableCursor();

    // Load raymarching shader
    // NOTE: Defining 0 (NULL) for vertex shader forces usage of internal default vertex shader
    Shader shader = LoadShader(0, "shaders/raymarching.frag");

    // Get shader locations for required uniforms
    int viewEyeLoc = GetShaderLocation(shader, "viewEye");
    int viewCenterLoc = GetShaderLocation(shader, "viewCenter");
    int runTimeLoc = GetShaderLocation(shader, "runTime");
    int resolutionLoc = GetShaderLocation(shader, "u_resolution");

    float resolution[2] = { (float)screenWidth, (float)screenHeight };
    SetShaderValue(shader, resolutionLoc, resolution, SHADER_UNIFORM_VEC2);

    float runTime = 0.0f;

    SetTargetFPS(60);                       // Set our game to run at 60 frames-per-second
    //--------------------------------------------------------------------------------------

    // Main game loop
    while (!WindowShouldClose())            // Detect window close button or ESC key
    {
        // Update
        //---------------------------------------------------------------------------------
        cameraMovement(cameraVec, camera.target);
        UpdateCamera(&camera);

        float cameraPos[3] = { cameraVec.x, cameraVec.y, cameraVec.z };
        float cameraTarget[3] = { camera.target.x+cameraVec.x, camera.target.y+cameraVec.y, camera.target.z+cameraVec.z};
        // float cameraTarget[3] = {camera.target.x,camera.target.y,camera.target.z};
        
        
        float deltaTime = GetFrameTime();
        runTime += deltaTime;

        // Set shader required uniform values
        SetShaderValue(shader, viewEyeLoc, cameraPos, SHADER_UNIFORM_VEC3);
        SetShaderValue(shader, viewCenterLoc, cameraTarget, SHADER_UNIFORM_VEC3);
        SetShaderValue(shader, runTimeLoc, &runTime, SHADER_UNIFORM_FLOAT);

        // Check if screen is resized
        if (IsWindowResized())
        {
            float resolution[2] = { (float)GetScreenWidth(), (float)GetScreenHeight() };
            SetShaderValue(shader, resolutionLoc, resolution, SHADER_UNIFORM_VEC2);
        }
        //----------------------------------------------------------------------------------

        // Draw
        //----------------------------------------------------------------------------------
        BeginDrawing();

            ClearBackground(RAYWHITE);
            // We only draw a white full-screen rectangle,
            // frame is generated in shader using raymarching
            BeginShaderMode(shader);
                DrawRectangle(0, 0, GetScreenWidth(), GetScreenHeight(), WHITE);
            EndShaderMode();

            DrawFPS(20,20);
            DrawText(TextFormat("%f, %f, %f", cameraPos[0],cameraPos[1],cameraPos[2]),30,40,10,GREEN);
            DrawText(TextFormat("%f, %f, %f", camera.target.x,camera.target.y,camera.target.z),30,50,10,BLUE);
        EndDrawing();
        //----------------------------------------------------------------------------------
    }

    // De-Initialization
    //--------------------------------------------------------------------------------------
    UnloadShader(shader);           // Unload shader

    CloseWindow();                  // Close window and OpenGL context
    //--------------------------------------------------------------------------------------

    return 0;
}