import * as T from 'three';
import {mesh} from '../geometry.mjs';
import data from './letters.json' with {type:'json'};
export function lettering(g,word,w,h,d,material,at,angle,tracking=20,slant=0){
  let pen=0, shapes=[];
  for(let letter of word){
    const [paths,advance]=data[letter], font=new T.ShapePath();
    for(const contour of paths)for(const [type,x,y,a,b,c,f] of contour){
      const X=x+pen+slant*y;
      if(type==='M')font.moveTo(X,y);
      if(type==='L')font.lineTo(X,y);
      if(type==='Q')font.quadraticCurveTo(X,y,pen+a+slant*b,b);
      if(type==='C')font.bezierCurveTo(X,y,pen+a+slant*b,b,pen+c+slant*f,f);
    }
    shapes.push(...font.toShapes(false));pen+=advance+tracking;
  }
  let geo=new T.ExtrudeGeometry(shapes,{depth:1,bevelEnabled:false,curveSegments:4});
  geo.computeBoundingBox();
  const size=geo.boundingBox.getSize(new T.Vector3());
  geo.center().scale(w/size.x,h/size.y,d);
  const o=mesh(g,word,material,geo);o.position.copy(at);o.rotation.y=angle;return o;
}
