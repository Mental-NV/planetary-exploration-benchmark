"""Compile, link, and draw the production fragment shader in Mesa GLES 3.
This is not a browser, user interaction, or performance test.
"""
import ctypes as c
import os
import subprocess
from pathlib import Path
os.environ.setdefault("EGL_PLATFORM", "surfaceless")
egl=c.CDLL("libEGL.so.1")
gl=c.CDLL("libGLESv2.so.2")
P=c.c_void_p
I=c.c_int
U=c.c_uint
F=c.c_float
S=c.c_char_p
def bind(lib,name,result,*args):
    f=getattr(lib,name)
    f.argtypes=args
    f.restype=result
    return f
def vals(*xs):return (I*len(xs))(*xs)
display=bind(egl,"eglGetDisplay",P,P)(None)
assert bind(egl,"eglInitialize",U,P,P,P)(display,None,None)
assert bind(egl,"eglBindAPI",U,U)(0x30a0)
config=P()
count=I()
assert bind(egl,"eglChooseConfig",U,P,P,P,I,P)(display,vals(0x3033,1,0x3040,0x40,0x3038),c.byref(config),1,c.byref(count))
assert count.value
surface=bind(egl,"eglCreatePbufferSurface",P,P,P,P)(display,config,vals(0x3057,64,0x3056,64,0x3038))
ctx=bind(egl,"eglCreateContext",P,P,P,P,P)(display,config,None,vals(0x3098,3,0x3038))
assert surface and ctx and bind(egl,"eglMakeCurrent",U,P,P,P,P)(display,surface,surface,ctx)
def shader(kind,source):
    handle=bind(gl,"glCreateShader",U,U)(kind)
    bind(gl,"glShaderSource",None,U,I,P,P)(handle,1,c.byref(S(source)),None)
    bind(gl,"glCompileShader",None,U)(handle)
    ok=I()
    bind(gl,"glGetShaderiv",None,U,U,P)(handle,0x8b81,c.byref(ok))
    if not ok.value:
        buf=c.create_string_buffer(8192)
        bind(gl,"glGetShaderInfoLog",None,U,I,P,P)(handle,len(buf),None,buf)
        raise AssertionError(buf.value.decode())
    return handle
vertex=b"#version 300 es\nvoid main(){vec2 x=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(x,0.,1.);}"
# Assemble with the same include list and cloud layer constants as WebGL.
fragment=subprocess.check_output(["node","--input-type=module","-e","""
import {readFile} from 'node:fs/promises';
import {shaderSources} from './src/shaders.js';
const {fragment,complete}=await shaderSources(url=>readFile(url,'utf8'));
process.stdout.write(complete(fragment));
"""],cwd=Path(__file__).resolve().parents[1])
program=bind(gl,"glCreateProgram",U)()
for handle in [shader(0x8b31,vertex),shader(0x8b30,fragment)]:
    bind(gl,"glAttachShader",None,U,U)(program,handle)
bind(gl,"glLinkProgram",None,U)(program)
ok=I()
bind(gl,"glGetProgramiv",None,U,U,P)(program,0x8b82,c.byref(ok))
assert ok.value, "GLSL program failed to link"
bind(gl,"glUseProgram",None,U)(program)
where=bind(gl,"glGetUniformLocation",I,U,S)
for name,value in {b"camera":(9,0,0),b"forwardDir":(-1,0,0),b"sun":(.271,.739,.617),b"upDir":(0,1,0),b"rightDir":(0,0,-1)}.items():
    bind(gl,"glUniform3f",None,I,F,F,F)(where(program,name),*value)
bind(gl,"glUniform2f",None,I,F,F)(where(program,b"viewport"),64,64)
bind(gl,"glUniform1f",None,I,F)(where(program,b"lens"),.44)
bind(gl,"glUniform1ui",None,I,U)(where(program,b"seed"),1487)
bind(gl,"glUniform1f",None,I,F)(where(program,b"exposure"),1.)
bind(gl,"glUniform1i",None,I,I)(where(program,b"airSteps"),12)
bind(gl,"glViewport",None,I,I,I,I)(0,0,64,64)
bind(gl,"glDrawArrays",None,U,I,I)(4,0,3)
read=bind(gl,"glReadPixels",None,I,I,I,I,U,U,P)
def pixel(x,y):
    p=(c.c_ubyte*4)()
    read(x,y,1,1,0x1908,0x1401,p)
    return list(p)
center,corner=pixel(32,32),pixel(0,0)
assert not bind(gl,"glGetError",U)()
assert center!=corner and center[3]==corner[3]==255,(center,corner)
print("GLES 3 compiled, linked and drew orbit shader;", "center",center,"corner",corner)
