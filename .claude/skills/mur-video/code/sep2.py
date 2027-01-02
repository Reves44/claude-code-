import sys,torch,torchaudio,soundfile as sf
m=torchaudio.pipelines.HDEMUCS_HIGH_MUSDB_PLUS.get_model().eval()
for f in sys.argv[1:]:
    a,sr=sf.read(f,dtype='float32');x=torchaudio.functional.resample(torch.tensor(a.T),sr,44100);mu,sd=x.mean(),x.std()
    with torch.inference_mode(): o=m(((x-mu)/sd)[None])[0]*sd+mu
    k=m.sources.index('vocals');sf.write(f[:-4]+'.voc.wav',o[k].numpy().T,44100);sf.write(f[:-4]+'.ins.wav',(o.sum(0)-o[k]).numpy().T,44100)
