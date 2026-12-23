importScripts('probability.js');
onmessage = ({data}) => postMessage(Gacha.models.map(m => Gacha.calculate(data,m.soft,m.pickup)));
