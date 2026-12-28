# swap.py picture.ktx2 out.glb : joachim-head2.glb with another picture for his head. Every other byte of the binary part is the same.
import sys,json,struct
f='/home/claude/ranke0802/moonforest/ArcherPreview/src/v03/models/joachim-head2.glb';b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:28+n+struct.unpack('<I',b[20+n:24+n])[0]];k=open(sys.argv[1],'rb').read()
m=[m for m in j['materials'] if 'head' in m['name']][0];t=j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']];i=t.get('source',t.get('extensions',{}).get('KHR_texture_basisu',{}).get('source'));vi=j['images'][i]['bufferView'];v=j['bufferViews'][vi];o,l=v.get('byteOffset',0),v['byteLength'];print('old picture',l,'new',len(k),'of buffer',v['buffer'])
nl=(len(k)+3)//4*4;end=(o+l+3)//4*4;d=nl-(end-o);out=B[:o]+k+b'\0'*(nl-len(k))+B[end:]
for w in j['bufferViews']:
    for q in(w,w.get('extensions',{}).get('EXT_meshopt_compression',{})):
        if q.get('buffer',0)==v['buffer'] and q.get('byteOffset',0)>=end and q is not v:q['byteOffset']+=d
v['byteLength']=len(k);j['buffers'][v['buffer']]['byteLength']=len(out);J=json.dumps(j,separators=(',',':')).encode();J+=b' '*(-len(J)%4);out+=b'\0'*(-len(out)%4)
open(sys.argv[2],'wb').write(b'glTF'+struct.pack('<II',2,28+len(J)+len(out))+struct.pack('<I',len(J))+b'JSON'+J+struct.pack('<I',len(out))+b'BIN\0'+out);print(sys.argv[2],28+len(J)+len(out),'was',len(b))
