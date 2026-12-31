// Sayfadaki img() ile aynı çizim + iki yön kanalı. gcc -O3 -march=native -fopenmp -shared -fPIC ras.c -o ras.so -lm
#include <math.h>
#include <string.h>
#include <stdint.h>
// P: noktalar, so: çizgi başlangıçları, gi: öbeklerin çizgileri, go: öbek başlangıçları, M: 2x2 dönüşüm, H: satır yüksekliği
void ras(const float*P,const int64_t*so,const int64_t*gi,const int64_t*go,int64_t G,const float*M,const float*H,int8_t*O,float*F){
#pragma omp parallel for schedule(dynamic,256)
 for(int64_t g=0;g<G;g++){const float*m=M+4*g;float b0=1e9,b1=1e9,b2=-1e9,b3=-1e9;int ns=go[g+1]-go[g];
  float r0=1e9,r1=1e9,r2=-1e9,r3=-1e9;
  for(int64_t q=go[g];q<go[g+1];q++)for(int64_t i=so[gi[q]];i<so[gi[q]+1];i++){float X=P[2*i],Y=P[2*i+1],x=m[0]*X+m[1]*Y,y=m[2]*X+m[3]*Y;if(x<b0)b0=x;if(x>b2)b2=x;if(y<b1)b1=y;if(y>b3)b3=y;if(X<r0)r0=X;if(X>r2)r2=X;if(Y<r1)r1=Y;if(Y>r3)r3=Y;}
  float o[784],a[784],c[784];memset(o,0,sizeof o);memset(a,0,sizeof a);memset(c,0,sizeof c);
  float w=b2-b0,h=b3-b1,D=w>h?w:h;if(D<1e-6f)D=1e-6f;float k=22/D,cx=(b0+b2)/2,cy=(b1+b3)/2;
  for(int64_t q=go[g];q<go[g+1];q++){int64_t A=so[gi[q]],B=so[gi[q]+1];int64_t n=B-A-1;if(n<1)n=1;
   for(int64_t i=0;i<n;i++){int64_t j=A+i+1<B?A+i+1:A+i;float X=P[2*(A+i)],Y=P[2*(A+i)+1],X2=P[2*j],Y2=P[2*j+1];
    float ax=(m[0]*X+m[1]*Y-cx)*k+14,ay=(m[2]*X+m[3]*Y-cy)*k+14,ex=(m[0]*X2+m[1]*Y2-cx)*k+14,ey=(m[2]*X2+m[3]*Y2-cy)*k+14,dx=ex-ax,dy=ey-ay,l=dx*dx+dy*dy;
    float c2=l>1e-9f?(dx*dx-dy*dy)/l:0,s2=l>1e-9f?2*dx*dy/l:0;
    int y0=floorf(fminf(ay,ey)-2),y1=ceilf(fmaxf(ay,ey)+2),x0=floorf(fminf(ax,ex)-2),x1=ceilf(fmaxf(ax,ex)+2);if(y0<0)y0=0;if(x0<0)x0=0;if(y1>27)y1=27;if(x1>27)x1=27;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float u=x+.5f-ax,v=y+.5f-ay,t=l>1e-9f?(u*dx+v*dy)/l:0;if(t<0)t=0;if(t>1)t=1;float uu=u-t*dx,vv=v-t*dy,d=1.5f-sqrtf(uu*uu+vv*vv);int z=y*28+x;if(d>o[z]){float e=d>1?1:d;o[z]=e;a[z]=e*c2;c[z]=e*s2;}}}}
  for(int z=0;z<784;z++){O[g*2352+z]=lrintf(o[z]*127);O[g*2352+784+z]=lrintf(a[z]*127);O[g*2352+1568+z]=lrintf(c[z]*127);}
  float f0=(r2-r0)/H[g],f1=(r3-r1)/H[g],f2=ns/4.f;F[3*g]=f0>4?4:f0;F[3*g+1]=f1>4?4:f1;F[3*g+2]=f2>1?1:f2;}
}
