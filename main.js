'use strict';

let gl;                         // The webgl context.
let surface;                    // A surface model
let shProgram;                  // A shader program
let lightProgram;               // A shader program that draws the light source marker
let spaceball;                  // A SimpleRotator object that lets the user rotate the view by mouse.
let lightAngle = 0;             // Current position of the light source on its orbit, radians

const LIGHT_ORBIT_RADIUS = 3.8;
const LIGHT_ORBIT_HEIGHT = 2.5; // Height of the orbit above the center of the surface
const LIGHT_SPEED = 0.8;        // Radians per second


// Constructor
function ShaderProgram(name, program) {

    this.name = name;
    this.prog = program;

    // Location of the attribute variable in the shader program.
    this.iAttribVertex = -1;
    this.iAttribNormal = -1;
    this.iAttribTangent = -1;
    this.iAttribTexCoords = -1;
    // Locations of the texture samplers: diffuse, specular, normal.
    this.iTMU0 = -1;
    this.iTMU1 = -1;
    this.iTMU2 = -1;
    // Location of the uniform with the light source position.
    this.iLightPosition = -1;
    // Locations of the uniform matrices.
    this.iModelViewMatrix = -1;
    this.iModelViewProjectionMatrix = -1;
    this.iNormalMatrix = -1;
    this.iProjectionMatrix = -1;

    this.Use = function() {
        gl.useProgram(this.prog);
    }
}


/* Position of the light source in the coordinate system of the surface:
 * a circle around the z axis of the knot. */
function getLightPosition() {
    return [
        LIGHT_ORBIT_RADIUS * Math.cos(lightAngle),
        LIGHT_ORBIT_RADIUS * Math.sin(lightAngle),
        a + LIGHT_ORBIT_HEIGHT
    ];
}


/* Draws the illuminated surface and the light source marker. */
function draw() {
    gl.clearColor(0,0,0,1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    /* Set the values of the projection transformation */
    let projection = m4.perspective(Math.PI/8, 1, 14, 32);

    /* Get the view matrix from the SimpleRotator object.*/
    let rotation = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707,0.707,0], 0.7);
    let translateToPointZero = m4.translation(0,0,-23);
    // The center of the knot is the point (0,0,a), move it to the origin
    let centerSurface = m4.translation(0,0,-a);

    let matAccum0 = m4.multiply(rotateToPointZero, m4.multiply(rotation, centerSurface) );
    let modelView = m4.multiply(translateToPointZero, matAccum0 );
    let modelViewProjection = m4.multiply(projection, modelView );

    /* Normals are transformed by the inverse transposed modelview matrix */
    let normalMatrix = m4.transpose(m4.inverse(modelView));

    /* The shader works in view space, so the light source goes there too */
    let lightPosition = m4.transformPoint(modelView, getLightPosition());

    shProgram.Use();
    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, modelView );
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection );
    gl.uniformMatrix4fv(shProgram.iNormalMatrix, false, normalMatrix );
    gl.uniform3fv(shProgram.iLightPosition, lightPosition );

    /* Numbers of the texture units, see Model.Draw */
    gl.uniform1i(shProgram.iTMU0, 0);
    gl.uniform1i(shProgram.iTMU1, 1);
    gl.uniform1i(shProgram.iTMU2, 2);

    surface.Draw();

    /* The marker is a single point, its vertex is a constant attribute (no buffer needed) */
    lightProgram.Use();
    gl.uniformMatrix4fv(lightProgram.iProjectionMatrix, false, projection );
    gl.disableVertexAttribArray(lightProgram.iAttribVertex);
    gl.vertexAttrib3fv(lightProgram.iAttribVertex, lightPosition );
    gl.drawArrays(gl.POINTS, 0, 1);
}


/* Moves the light source and redraws the scene, called by the browser for every frame.
 * time - milliseconds since the page was opened */
function animate(time) {
    lightAngle = LIGHT_SPEED * time / 1000;
    draw();
    requestAnimationFrame(animate);
}


/* Rebuilds the surface with the granularity set by the sliders */
function updateSurface() {
    const uSteps = parseInt(document.getElementById("uSteps").value);
    const vSteps = parseInt(document.getElementById("vSteps").value);

    let data = {};
    CreateSurfaceData(data, uSteps, vSteps);
    surface.BufferData(data.verticesF32, data.normalsF32, data.tangentsF32, data.texcoordsF32, data.indicesU16);

    document.getElementById("uStepsValue").textContent = uSteps;
    document.getElementById("vStepsValue").textContent = vSteps;
}


/* Initialize the WebGL context. Called from init() */
function initGL() {
    let prog = createProgram( gl, vertexShaderSource, fragmentShaderSource );

    shProgram = new ShaderProgram('Basic', prog);
    shProgram.Use();

    shProgram.iAttribVertex              = gl.getAttribLocation(prog, "vertex");
    shProgram.iAttribNormal              = gl.getAttribLocation(prog, "normal");
    shProgram.iAttribTangent             = gl.getAttribLocation(prog, "tangent");
    shProgram.iAttribTexCoords           = gl.getAttribLocation(prog, "tex");
    shProgram.iModelViewMatrix           = gl.getUniformLocation(prog, "ModelViewMatrix");
    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(prog, "ModelViewProjectionMatrix");
    shProgram.iNormalMatrix              = gl.getUniformLocation(prog, "NormalMatrix");
    shProgram.iLightPosition             = gl.getUniformLocation(prog, "lightPosition");
    shProgram.iTMU0                      = gl.getUniformLocation(prog, "iTMU0");
    shProgram.iTMU1                      = gl.getUniformLocation(prog, "iTMU1");
    shProgram.iTMU2                      = gl.getUniformLocation(prog, "iTMU2");

    let lightProg = createProgram( gl, lightVertexShaderSource, lightFragmentShaderSource );

    lightProgram = new ShaderProgram('Light', lightProg);
    lightProgram.iAttribVertex           = gl.getAttribLocation(lightProg, "vertex");
    lightProgram.iProjectionMatrix       = gl.getUniformLocation(lightProg, "ProjectionMatrix");

    surface = new Model('Clover Knot');
    updateSurface();

    surface.idTextureDiffuse  = LoadTexture("./textures/diffuse.png");
    surface.idTextureSpecular = LoadTexture("./textures/specular.png");
    surface.idTextureNormal   = LoadTexture("./textures/normal.png");

    gl.enable(gl.DEPTH_TEST);
}


/* Creates a program for use in the WebGL context gl, and returns the
 * identifier for that program.  If an error occurs while compiling or
 * linking the program, an exception of type Error is thrown.  The error
 * string contains the compilation or linking error.  If no error occurs,
 * the program identifier is the return value of the function.
 * The second and third parameters are strings that contain the
 * source code for the vertex shader and for the fragment shader.
 */
function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader( gl.VERTEX_SHADER );
    gl.shaderSource(vsh,vShader);
    gl.compileShader(vsh);
    if ( ! gl.getShaderParameter(vsh, gl.COMPILE_STATUS) ) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
     }
    let fsh = gl.createShader( gl.FRAGMENT_SHADER );
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if ( ! gl.getShaderParameter(fsh, gl.COMPILE_STATUS) ) {
       throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog,vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if ( ! gl.getProgramParameter( prog, gl.LINK_STATUS) ) {
       throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}


/**
 * initialization function that will be called when the page has loaded
 */
function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if ( ! gl ) {
            throw "Browser does not support WebGL";
        }
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();  // initialize the WebGL graphics context
    }
    catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize the WebGL graphics context: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);

    document.getElementById("uSteps").addEventListener("input", updateSurface);
    document.getElementById("vSteps").addEventListener("input", updateSurface);

    requestAnimationFrame(animate);
}
