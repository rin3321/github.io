importScripts('probability.js');
onmessage = ({data}) => postMessage([false,true].map(s => Gacha.calculate(data,s)));
