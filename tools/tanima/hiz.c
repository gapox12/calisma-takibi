// Zamana göre dizili çizgileri etiketteki işaretlere paylaştırır (Viterbi)
#include <stdint.h>
#include <string.h>
#include <stdlib.h>
// her mürekkep: n çizgi, m işaret; lp: [n][K] öbek başına sınıf puanları satırı (gidx), C sınıf
void hiz(int64_t I,const int64_t*ns,const int64_t*ms,const int64_t*toff,const int32_t*tk,const int64_t*goff,int K,int C,const float*lp,const int32_t*kmax,float*S,int32_t*cut){
#pragma omp parallel for schedule(dynamic,64)
 for(int64_t q=0;q<I;q++){int n=ns[q],m=ms[q];const int32_t*T=tk+toff[q];const float*L=lp+goff[q]*C;S[q]=-1e9;if(m>n||m<1)continue;
  float*D=malloc(sizeof(float)*(n+1)*(m+1));int*B=malloc(sizeof(int)*(n+1)*(m+1));for(int i=0;i<(n+1)*(m+1);i++)D[i]=-1e9f;D[0]=0;
  for(int j=1;j<=m;j++){int c=T[j-1],km=kmax[c];if(km>K)km=K;for(int e=j;e<=n-(m-j);e++)for(int k=1;k<=km&&k<=e;k++){float p=D[(e-k)*(m+1)+j-1];if(p<-1e8f)continue;float v=p+L[((int64_t)(e-k)*K+k-1)*C+c];if(v>D[e*(m+1)+j]){D[e*(m+1)+j]=v;B[e*(m+1)+j]=k;}}}
  S[q]=D[n*(m+1)+m];if(S[q]>-1e8f){int e=n;for(int j=m;j>0;j--){cut[toff[q]+j-1]=B[e*(m+1)+j];e-=B[e*(m+1)+j];}}
  free(D);free(B);}
}
